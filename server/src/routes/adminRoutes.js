import express from 'express';
import crypto from 'crypto';
import suggestionService from '../services/suggestionService.js';
import adminService from '../services/adminService.js';
import { 
  SuggestionResponseDTO 
} from '../dto/suggestion.dto.js';
import { 
  AdminVerifyDTO, 
  AdminVerifyResponseDTO, 
  ActivityLogResponseDTO,
  OnlineAdminResponseDTO 
} from '../dto/admin.dto.js';
import { 
  UpdateStatusDTO, 
  UpdatePriorityDTO, 
  BulkDeleteDTO 
} from '../dto/suggestion.dto.js';
import { 
  updateStatusValidator, 
  updatePriorityValidator, 
  suggestionIdValidator, 
  bulkDeleteValidator,
  paginationValidator 
} from '../validators/suggestion.validator.js';
import { 
  adminVerifyValidator, 
  activityLogQueryValidator 
} from '../validators/admin.validator.js';
import { handleValidationErrors } from '../middleware/validationMiddleware.js';
import { verifyAdminIdentity, verifyAdminPassword, requireDeveloperRole } from '../middleware/adminMiddleware.js';
import studentAuthService from '../services/studentAuthService.js';
import twoFactorService from '../services/twoFactorService.js';
import { isEmailConfigured, sendStudentStatusUpdateEmail } from '../services/emailService.js';
import StudentUser from '../models/StudentUser.js';
import { maskEmail } from '../utils/totp.js';
import notificationEmitter from '../utils/notificationEmitter.js';
import { allowedOrigins, isOriginAllowed } from '../config/cors.js';
import logger from '../utils/logger.js';

const router = express.Router();
const SESSION_NAME = process.env.SESSION_NAME || 'innovoice.sid';
const IS_PROD = process.env.NODE_ENV === 'production';

// Short-lived single-use SSE tickets (avoids passing long-lived JWT / 2FA tokens in URL query strings)
const SSE_TICKET_TTL_MS = 30 * 1000;
const sseTickets = new Map();

function issueSseTicket(adminInfo) {
  const now = Date.now();
  // Prune any expired tickets opportunistically
  for (const [key, entry] of sseTickets.entries()) {
    if (entry.expiresAt <= now) {
      sseTickets.delete(key);
    }
  }
  const ticket = crypto.randomBytes(32).toString('hex');
  sseTickets.set(ticket, {
    email: adminInfo?.email || null,
    role: adminInfo?.role || null,
    expiresAt: now + SSE_TICKET_TTL_MS
  });
  return ticket;
}

function consumeSseTicket(ticket) {
  if (!ticket || typeof ticket !== 'string') return null;
  const entry = sseTickets.get(ticket);
  if (!entry) return null;
  // Single-use: always delete immediately
  sseTickets.delete(ticket);
  if (entry.expiresAt <= Date.now()) {
    return null;
  }
  return entry;
}

// POST /api/admin/live-stream/ticket - Exchange header-authenticated admin session for a 30s single-use SSE ticket
router.post('/live-stream/ticket', verifyAdminPassword, (req, res) => {
  const ticket = issueSseTicket(req.adminInfo);
  return res.json({
    success: true,
    ticket,
    expiresInMs: SSE_TICKET_TTL_MS
  });
});

// GET /api/admin/live-stream - Server-Sent Events (SSE) stream for real-time notifications
router.get('/live-stream', async (req, res) => {
  let isAuthorized = false;
  let ticketVerified2fa = false;
  let adminEmail = null;

  // 1. Prefer short-lived single-use SSE ticket (already passed verifyAdminPassword + 2FA)
  const rawTicket = typeof req.query.ticket === 'string' ? req.query.ticket : null;
  if (rawTicket) {
    const consumed = consumeSseTicket(rawTicket);
    if (consumed) {
      isAuthorized = true;
      ticketVerified2fa = true;
      adminEmail = consumed.email;
    }
  }

  // 2. Fallback to HttpOnly session cookie (no long-lived JWT in URL query strings)
  if (!isAuthorized && req.session?.admin) {
    isAuthorized = true;
    adminEmail = req.session.admin.email || null;
  }

  if (!isAuthorized) {
    return res.status(401).json({ success: false, message: 'Unauthorized for live stream' });
  }

  // Enforce 2FA on cookie-based live-stream connections when enabled
  if (!ticketVerified2fa && adminEmail) {
    const security = await twoFactorService.findSecurity(adminEmail);
    if (security?.twoFactorEnabled && !twoFactorService.isRequest2faVerified(req, security)) {
      return res.status(403).json({ success: false, code: 'TWO_FACTOR_REQUIRED', message: 'Two-factor authentication required' });
    }
  }

  // Determine safe origin for CORS using the shared allowlist/wildcard policy
  const reqOrigin = req.headers.origin;
  if (reqOrigin && !isOriginAllowed(reqOrigin)) {
    logger.warn(`Blocked SSE stream by CORS: origin ${reqOrigin} is not in allowed origins`);
    return res.status(403).json({ success: false, message: 'Origin not allowed' });
  }
  const streamOrigin = reqOrigin || allowedOrigins[0];

  // Set SSE headers
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
    'Access-Control-Allow-Origin': streamOrigin,
    'Access-Control-Allow-Credentials': 'true'
  });

  res.write(`event: connected\ndata: ${JSON.stringify({ message: 'Live stream connected', time: new Date() })}\n\n`);

  const onNewSuggestion = (suggestionData) => {
    try {
      res.write(`event: new_suggestion\ndata: ${JSON.stringify(suggestionData)}\n\n`);
    } catch (err) {
      logger.error('Error sending SSE message', { error: err.message });
    }
  };

  notificationEmitter.on('new_suggestion', onNewSuggestion);

  // Keep-alive heartbeat every 20 seconds to prevent proxy drop
  const keepAliveTimer = setInterval(() => {
    try {
      res.write(': keep-alive ping\n\n');
    } catch (e) {}
  }, 20000);

  req.on('close', () => {
    clearInterval(keepAliveTimer);
    notificationEmitter.off('new_suggestion', onNewSuggestion);
  });
});

// POST /api/admin/verify - Passkey authentication decommissioned
router.post('/verify', (req, res) => {
  return res.status(403).json({
    success: false,
    message: 'Passkey login has been decommissioned for security. Please sign in with your authorized SSG Google Account.'
  });
});

// GET /api/admin/me - Validate session and return admin info + 2FA state
router.get('/me', verifyAdminIdentity, async (req, res) => {
  try {
    const responseDto = new AdminVerifyResponseDTO(req.adminInfo);
    const email = req.adminInfo?.email;
    const security = email ? await twoFactorService.findSecurity(email) : null;
    const twoFactorEnabled = Boolean(security?.twoFactorEnabled);
    const isVerified = twoFactorEnabled
      ? twoFactorService.isRequest2faVerified(req, security)
      : true;

    res.json({
      success: true,
      admin: responseDto,
      requires2FA: twoFactorEnabled && !isVerified,
      twoFactorEnabled,
      twoFactorMethod: security?.twoFactorMethod || null,
      emailMasked: email ? maskEmail(email) : null,
      preferences: security?.preferences || { soundEnabled: true, darkMode: false }
    });
  } catch (error) {
    logger.error('Error in /api/admin/me', { error: error.message });
    res.status(500).json({ success: false, message: 'Failed to load admin session' });
  }
});

// POST /api/admin/logout - Log logout activity
router.post('/logout', verifyAdminIdentity, async (req, res) => {
  try {
    adminService.setAdminOffline(req.adminInfo.label);
    await adminService.logActivity(req, 'logout', {});

    if (req.session) {
      delete req.session.admin2faVerifiedEmail;
      req.session.destroy(() => {
        res.clearCookie(SESSION_NAME, { sameSite: IS_PROD ? 'none' : 'lax', secure: IS_PROD });
        res.json({ success: true, message: 'Logged out successfully' });
      });
    } else {
      res.json({ success: true, message: 'Logged out successfully' });
    }
  } catch (error) {
    logger.error('Error in logout endpoint', { error: error.message });
    res.status(500).json({
      success: false,
      message: 'Logout failed. Please try again later.'
    });
  }
});

// POST /api/admin/logout-beacon - Handle offline status when tab closes or reloads (cookie-only)
router.post('/logout-beacon', async (req, res) => {
  try {
    if (req.session?.admin) {
      adminService.setAdminOffline(req.session.admin.label);
    }

    res.json({ success: true });
  } catch (error) {
    logger.error('Error in logout beacon endpoint', { error: error.message });
    res.json({ success: true }); // Always return success for beacon
  }
});

// POST /api/admin/heartbeat - Update last seen time and return online admins in one roundtrip
router.post('/heartbeat', verifyAdminPassword, async (req, res) => {
  try {
    adminService.updateHeartbeat(req.adminInfo.label, req.adminInfo);
    const onlineList = adminService.getOnlineAdmins();
    const responseDtos = onlineList.map(admin => new OnlineAdminResponseDTO(admin));
    res.json({ success: true, onlineAdmins: responseDtos });
  } catch (error) {
    logger.error('Error in heartbeat endpoint', { error: error.message });
    res.status(500).json({
      success: false,
      message: 'Heartbeat failed'
    });
  }
});

// GET /api/admin/online - Get list of online admins
router.get('/online', verifyAdminPassword, async (req, res) => {
  try {
    const onlineList = adminService.getOnlineAdmins();
    const responseDtos = onlineList.map(admin => new OnlineAdminResponseDTO(admin));
    
    res.json({
      success: true,
      data: responseDtos
    });
  } catch (error) {
    logger.error('Error in get online admins endpoint', { error: error.message });
    res.status(500).json({
      success: false,
      message: 'Failed to fetch online admins'
    });
  }
});

// GET /api/admin/suggestions - Get all suggestions with full details
router.get(
  '/suggestions', 
  verifyAdminPassword, 
  paginationValidator, 
  handleValidationErrors, 
  async (req, res) => {
    try {
      const filters = {
        category: req.query.category,
        status: req.query.status,
        priority: req.query.priority,
        unread: req.query.unread,
        search: req.query.search,
        dateFrom: req.query.dateFrom,
        dateTo: req.query.dateTo,
        sort: req.query.sort || 'newest',
        view: req.query.view,
        trash: req.query.trash,
        archived: req.query.archived,
        identity: req.query.identity,
        id: req.query.id
      };
      
      const pagination = {
        page: parseInt(req.query.page) || 1,
        limit: parseInt(req.query.limit) || 20
      };
      
      const result = await suggestionService.getSuggestions(filters, pagination);
      
      // Map to response DTOs
      const responseDtos = result.suggestions.map(s => new SuggestionResponseDTO(s));
      
      res.json({
        success: true,
        data: responseDtos,
        pagination: result.pagination
      });
    } catch (error) {
      logger.error('Error in get suggestions endpoint', { error: error.message });
      res.status(500).json({
        success: false,
        message: 'Failed to fetch suggestions'
      });
    }
  }
);

// GET /api/admin/suggestions/:id - Get single suggestion
router.get(
  '/suggestions/:id', 
  verifyAdminPassword, 
  suggestionIdValidator, 
  handleValidationErrors, 
  async (req, res) => {
    try {
      const suggestion = await suggestionService.getSuggestionById(req.params.id);
      
      if (!suggestion) {
        return res.status(404).json({
          success: false,
          message: 'Suggestion not found'
        });
      }

      await adminService.logActivity(req, 'view_suggestion', {
        suggestionId: suggestion._id,
        suggestionTitle: suggestion.title,
        suggestionTrackingCode: suggestion.trackingCode
      });

      const responseDto = new SuggestionResponseDTO(suggestion);
      res.json({ success: true, data: responseDto });
    } catch (error) {
      logger.error('Error in get suggestion by ID endpoint', { error: error.message });
      res.status(500).json({
        success: false,
        message: 'Failed to fetch suggestion'
      });
    }
  }
);

// PUT /api/admin/suggestions/:id/status - Update suggestion status
router.put(
  '/suggestions/:id/status', 
  verifyAdminPassword, 
  updateStatusValidator, 
  handleValidationErrors, 
  async (req, res) => {
    try {
      const dto = new UpdateStatusDTO(req.body);
      const result = await suggestionService.updateStatus(req.params.id, dto, req.adminInfo);
      
      if (!result) {
        return res.status(404).json({
          success: false,
          message: 'Suggestion not found'
        });
      }

      await adminService.logActivity(req, 'update_status', {
        suggestionId: result.suggestion._id,
        suggestionTitle: result.suggestion.title,
        suggestionTrackingCode: result.suggestion.trackingCode,
        extra: { oldStatus: result.oldStatus, newStatus: dto.status, notes: dto.notes }
      });

      // Automatically email verified (non-anonymous) students when status changes or an official public note is added
      let emailNotification = { queued: false, reason: null };
      const shouldNotifyStudent =
        !result.suggestion.isAnonymous &&
        (result.oldStatus !== dto.status || Boolean(dto.notes));

      if (shouldNotifyStudent) {
        let recipientEmail = (result.suggestion.submitter?.email || '').trim().toLowerCase();
        let recipientName = result.suggestion.submitter?.name || '';

        if (!recipientEmail && result.suggestion.userId) {
          try {
            const linkedStudent = await StudentUser.findById(result.suggestion.userId)
              .select('email name')
              .lean();
            if (linkedStudent?.email) {
              recipientEmail = linkedStudent.email.trim().toLowerCase();
              if (!recipientName && linkedStudent.name) {
                recipientName = linkedStudent.name;
              }
            }
          } catch (lookupErr) {
            logger.warn('Failed to look up linked student for email notification', {
              error: lookupErr.message
            });
          }
        }

        if (recipientEmail && isEmailConfigured()) {
          const clientOrigin = req.get('origin') || '';
          emailNotification = { queued: true, recipient: recipientEmail };
          // Non-blocking send so admin UI stays instantaneous
          sendStudentStatusUpdateEmail({
            to: recipientEmail,
            studentName: recipientName,
            trackingCode: result.suggestion.trackingCode,
            title: result.suggestion.title,
            oldStatus: result.oldStatus,
            newStatus: dto.status,
            notes: dto.notes,
            officerLabel: req.adminInfo?.label || 'SSG Administration',
            clientOrigin
          }).catch((mailErr) => {
            logger.error('Failed to send automated student status email', {
              to: recipientEmail,
              trackingCode: result.suggestion.trackingCode,
              error: mailErr.message
            });
          });
        } else if (recipientEmail && !isEmailConfigured()) {
          emailNotification = { queued: false, reason: 'smtp_not_configured' };
        }
      }

      const responseDto = new SuggestionResponseDTO(result.suggestion);
      res.json({
        success: true,
        message: 'Status updated successfully',
        data: responseDto,
        emailNotification
      });
    } catch (error) {
      logger.error('Error in update status endpoint', { error: error.message });
      res.status(500).json({
        success: false,
        message: 'Failed to update status'
      });
    }
  }
);

// POST /api/admin/suggestions/:id/internal-notes - Add private officer-only internal note
router.post(
  '/suggestions/:id/internal-notes',
  verifyAdminPassword,
  suggestionIdValidator,
  handleValidationErrors,
  async (req, res) => {
    try {
      const content = String(req.body?.content || '').trim();
      if (!content) {
        return res.status(400).json({
          success: false,
          message: 'Internal note content is required'
        });
      }
      if (content.length > 2000) {
        return res.status(400).json({
          success: false,
          message: 'Internal note must be 2,000 characters or fewer'
        });
      }

      const suggestion = await suggestionService.addInternalNote(
        req.params.id,
        content,
        req.adminInfo
      );

      if (!suggestion) {
        return res.status(404).json({
          success: false,
          message: 'Suggestion not found'
        });
      }

      await adminService.logActivity(req, 'add_internal_note', {
        suggestionId: suggestion._id,
        suggestionTitle: suggestion.title,
        suggestionTrackingCode: suggestion.trackingCode,
        extra: { noteLength: content.length }
      });

      const responseDto = new SuggestionResponseDTO(suggestion);
      res.status(201).json({
        success: true,
        message: 'Internal officer note added',
        data: responseDto
      });
    } catch (error) {
      logger.error('Error in add internal note endpoint', { error: error.message });
      res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Failed to add internal note'
      });
    }
  }
);

// DELETE /api/admin/suggestions/:id/internal-notes/:noteId - Delete an internal officer note
router.delete(
  '/suggestions/:id/internal-notes/:noteId',
  verifyAdminPassword,
  suggestionIdValidator,
  handleValidationErrors,
  async (req, res) => {
    try {
      const result = await suggestionService.deleteInternalNote(
        req.params.id,
        req.params.noteId,
        req.adminInfo
      );

      if (result.notFound) {
        return res.status(404).json({
          success: false,
          message: 'Suggestion not found'
        });
      }
      if (result.noteNotFound) {
        return res.status(404).json({
          success: false,
          message: 'Internal note not found'
        });
      }
      if (result.forbidden) {
        return res.status(403).json({
          success: false,
          message: 'You can only delete your own internal notes'
        });
      }

      await adminService.logActivity(req, 'delete_internal_note', {
        suggestionId: result.suggestion._id,
        suggestionTitle: result.suggestion.title,
        suggestionTrackingCode: result.suggestion.trackingCode
      });

      const responseDto = new SuggestionResponseDTO(result.suggestion);
      res.json({
        success: true,
        message: 'Internal note deleted',
        data: responseDto
      });
    } catch (error) {
      logger.error('Error in delete internal note endpoint', { error: error.message });
      res.status(500).json({
        success: false,
        message: 'Failed to delete internal note'
      });
    }
  }
);

// PUT /api/admin/suggestions/:id/priority - Update suggestion priority
router.put(
  '/suggestions/:id/priority', 
  verifyAdminPassword, 
  updatePriorityValidator, 
  handleValidationErrors, 
  async (req, res) => {
    try {
      const dto = new UpdatePriorityDTO(req.body);
      const result = await suggestionService.updatePriority(req.params.id, dto, req.adminInfo);
      
      if (!result) {
        return res.status(404).json({
          success: false,
          message: 'Suggestion not found'
        });
      }

      await adminService.logActivity(req, 'update_priority', {
        suggestionId: result.suggestion._id,
        suggestionTitle: result.suggestion.title,
        suggestionTrackingCode: result.suggestion.trackingCode,
        extra: { oldPriority: result.oldPriority, newPriority: dto.priority }
      });

      const responseDto = new SuggestionResponseDTO(result.suggestion);
      res.json({
        success: true,
        message: 'Priority updated successfully',
        data: responseDto
      });
    } catch (error) {
      logger.error('Error in update priority endpoint', { error: error.message });
      res.status(500).json({
        success: false,
        message: 'Failed to update priority'
      });
    }
  }
);

// PUT /api/admin/suggestions/:id/read - Mark suggestion as read
router.put(
  '/suggestions/:id/read', 
  verifyAdminPassword, 
  suggestionIdValidator, 
  handleValidationErrors, 
  async (req, res) => {
    try {
      const suggestion = await suggestionService.markAsRead(req.params.id, req.adminInfo);
      
      if (!suggestion) {
        return res.status(404).json({
          success: false,
          message: 'Suggestion not found'
        });
      }

      if (suggestion.isRead && suggestion.readBy === req.adminInfo.label) {
        await adminService.logActivity(req, 'mark_read', {
          suggestionId: suggestion._id,
          suggestionTitle: suggestion.title,
          suggestionTrackingCode: suggestion.trackingCode
        });
      }

      const responseDto = new SuggestionResponseDTO(suggestion);
      res.json({
        success: true,
        message: 'Suggestion marked as read',
        data: responseDto
      });
    } catch (error) {
      logger.error('Error in mark as read endpoint', { error: error.message });
      res.status(500).json({
        success: false,
        message: 'Failed to mark as read'
      });
    }
  }
);

// PUT /api/admin/suggestions/:id/archive - Toggle archive status
router.put(
  '/suggestions/:id/archive', 
  verifyAdminPassword, 
  suggestionIdValidator, 
  handleValidationErrors, 
  async (req, res) => {
    try {
      const result = await suggestionService.toggleArchive(req.params.id, req.adminInfo);
      
      if (!result) {
        return res.status(404).json({
          success: false,
          message: 'Suggestion not found'
        });
      }

      await adminService.logActivity(
        req, 
        result.wasArchived ? 'unarchive_suggestion' : 'archive_suggestion', 
        {
          suggestionId: result.suggestion._id,
          suggestionTitle: result.suggestion.title,
          suggestionTrackingCode: result.suggestion.trackingCode
        }
      );

      const responseDto = new SuggestionResponseDTO(result.suggestion);
      res.json({
        success: true,
        message: result.suggestion.isArchived ? 'Suggestion archived' : 'Suggestion unarchived',
        data: responseDto
      });
    } catch (error) {
      logger.error('Error in toggle archive endpoint', { error: error.message });
      res.status(500).json({
        success: false,
        message: 'Failed to update archive status'
      });
    }
  }
);

// PUT /api/admin/suggestions/:id/trash - Move suggestion to trash (soft delete)
router.put(
  '/suggestions/:id/trash',
  verifyAdminPassword,
  suggestionIdValidator,
  handleValidationErrors,
  async (req, res) => {
    try {
      const reason = req.body?.reason || null;
      const suggestion = await suggestionService.moveToTrash(req.params.id, req.adminInfo, reason);
      
      if (!suggestion) {
        return res.status(404).json({
          success: false,
          message: 'Suggestion not found'
        });
      }

      await adminService.logActivity(req, 'delete_suggestion', {
        suggestionId: suggestion._id,
        suggestionTitle: suggestion.title,
        suggestionTrackingCode: suggestion.trackingCode,
        extra: { type: 'soft_delete', to: 'trash', reason: suggestion.deletedReason }
      });

      const responseDto = new SuggestionResponseDTO(suggestion);
      res.json({
        success: true,
        message: 'Suggestion moved to trash',
        data: responseDto
      });
    } catch (error) {
      logger.error('Error in move to trash endpoint', { error: error.message });
      res.status(500).json({
        success: false,
        message: 'Failed to move suggestion to trash'
      });
    }
  }
);

// PUT /api/admin/suggestions/:id/restore - Restore suggestion from trash
router.put(
  '/suggestions/:id/restore',
  verifyAdminPassword,
  suggestionIdValidator,
  handleValidationErrors,
  async (req, res) => {
    try {
      const suggestion = await suggestionService.restoreFromTrash(req.params.id, req.adminInfo);
      
      if (!suggestion) {
        return res.status(404).json({
          success: false,
          message: 'Suggestion not found'
        });
      }

      await adminService.logActivity(req, 'restore_suggestion', {
        suggestionId: suggestion._id,
        suggestionTitle: suggestion.title,
        suggestionTrackingCode: suggestion.trackingCode,
        extra: { from: 'trash', to: 'inbox' }
      });

      const responseDto = new SuggestionResponseDTO(suggestion);
      res.json({
        success: true,
        message: 'Suggestion restored to inbox',
        data: responseDto
      });
    } catch (error) {
      logger.error('Error in restore suggestion endpoint', { error: error.message });
      res.status(500).json({
        success: false,
        message: 'Failed to restore suggestion'
      });
    }
  }
);

// DELETE /api/admin/suggestions/:id/permanent - Permanently delete suggestion
router.delete(
  '/suggestions/:id/permanent',
  verifyAdminPassword,
  requireDeveloperRole,
  suggestionIdValidator,
  handleValidationErrors,
  async (req, res) => {
    try {
      const suggestionInfo = await suggestionService.permanentDelete(req.params.id, req.adminInfo);
      
      if (!suggestionInfo) {
        return res.status(404).json({
          success: false,
          message: 'Suggestion not found'
        });
      }

      await adminService.logActivity(req, 'permanent_delete', {
        suggestionId: suggestionInfo.id,
        suggestionTitle: suggestionInfo.title,
        suggestionTrackingCode: suggestionInfo.trackingCode
      });

      res.json({
        success: true,
        message: 'Suggestion permanently deleted'
      });
    } catch (error) {
      logger.error('Error in permanent delete endpoint', { error: error.message });
      res.status(500).json({
        success: false,
        message: 'Failed to permanently delete suggestion'
      });
    }
  }
);

// DELETE /api/admin/suggestions/:id - Soft-delete (backward compatible)
router.delete(
  '/suggestions/:id', 
  verifyAdminPassword, 
  suggestionIdValidator, 
  handleValidationErrors, 
  async (req, res) => {
    try {
      const reason = req.body?.reason || null;
      const suggestion = await suggestionService.moveToTrash(req.params.id, req.adminInfo, reason);
      
      if (!suggestion) {
        return res.status(404).json({
          success: false,
          message: 'Suggestion not found'
        });
      }

      await adminService.logActivity(req, 'delete_suggestion', {
        suggestionId: suggestion._id,
        suggestionTitle: suggestion.title,
        suggestionTrackingCode: suggestion.trackingCode,
        extra: { type: 'soft_delete', to: 'trash', reason: suggestion.deletedReason }
      });

      res.json({
        success: true,
        message: 'Suggestion moved to trash'
      });
    } catch (error) {
      logger.error('Error in delete suggestion endpoint', { error: error.message });
      res.status(500).json({
        success: false,
        message: 'Failed to delete suggestion'
      });
    }
  }
);

// POST /api/admin/suggestions/bulk-trash - Bulk soft delete
router.post(
  '/suggestions/bulk-trash',
  verifyAdminPassword,
  bulkDeleteValidator,
  handleValidationErrors,
  async (req, res) => {
    try {
      const dto = new BulkDeleteDTO(req.body);
      if (dto.ids.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'No suggestion IDs provided'
        });
      }

      const reason = req.body?.reason || null;
      const result = await suggestionService.bulkTrash(dto.ids, req.adminInfo, reason);
      await adminService.logActivity(req, 'bulk_delete', {
        extra: { count: result.trashedCount, action: 'bulk_trash', reason }
      });

      res.json({
        success: true,
        message: `${result.trashedCount} suggestion(s) moved to trash`,
        trashedCount: result.trashedCount
      });
    } catch (error) {
      logger.error('Error in bulk trash endpoint', { error: error.message });
      res.status(500).json({
        success: false,
        message: 'Failed to move suggestions to trash'
      });
    }
  }
);

// POST /api/admin/suggestions/bulk-restore - Bulk restore
router.post(
  '/suggestions/bulk-restore',
  verifyAdminPassword,
  bulkDeleteValidator,
  handleValidationErrors,
  async (req, res) => {
    try {
      const dto = new BulkDeleteDTO(req.body);
      if (dto.ids.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'No suggestion IDs provided'
        });
      }

      const result = await suggestionService.bulkRestore(dto.ids, req.adminInfo);
      await adminService.logActivity(req, 'restore_suggestion', {
        extra: { count: result.restoredCount, action: 'bulk_restore' }
      });

      res.json({
        success: true,
        message: `${result.restoredCount} suggestion(s) restored`,
        restoredCount: result.restoredCount
      });
    } catch (error) {
      logger.error('Error in bulk restore endpoint', { error: error.message });
      res.status(500).json({
        success: false,
        message: 'Failed to restore suggestions'
      });
    }
  }
);

// POST /api/admin/suggestions/empty-trash - Empty all trash
router.post(
  '/suggestions/empty-trash',
  verifyAdminPassword,
  requireDeveloperRole,
  async (req, res) => {
    try {
      const result = await suggestionService.emptyTrash(req.adminInfo);
      await adminService.logActivity(req, 'empty_trash', {
        extra: { count: result.deletedCount }
      });

      res.json({
        success: true,
        message: `Trash emptied (${result.deletedCount} items permanently deleted)`,
        deletedCount: result.deletedCount
      });
    } catch (error) {
      logger.error('Error in empty trash endpoint', { error: error.message });
      res.status(500).json({
        success: false,
        message: 'Failed to empty trash'
      });
    }
  }
);

// POST /api/admin/suggestions/bulk-delete - Bulk permanent delete
router.post(
  '/suggestions/bulk-delete', 
  verifyAdminPassword, 
  requireDeveloperRole,
  bulkDeleteValidator, 
  handleValidationErrors, 
  async (req, res) => {
    try {
      const dto = new BulkDeleteDTO(req.body);
      
      if (dto.ids.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'No suggestion IDs provided'
        });
      }

      const result = await suggestionService.bulkPermanentDelete(dto.ids, req.adminInfo);

      await adminService.logActivity(req, 'bulk_delete', {
        extra: { 
          count: result.deletedCount,
          deletedSuggestions: result.deletedInfo
        }
      });

      res.json({
        success: true,
        message: `${result.deletedCount} suggestions permanently deleted`,
        deletedCount: result.deletedCount
      });
    } catch (error) {
      logger.error('Error in bulk delete endpoint', { error: error.message });
      res.status(500).json({
        success: false,
        message: 'Failed to delete suggestions'
      });
    }
  }
);

// GET /api/admin/stats - Get dashboard statistics
router.get('/stats', verifyAdminPassword, async (req, res) => {
  try {
    const stats = await suggestionService.getStatistics();
    
    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    logger.error('Error in get stats endpoint', { error: error.message });
    res.status(500).json({
      success: false,
      message: 'Failed to fetch statistics'
    });
  }
});

// GET /api/admin/activity-logs - Get activity logs
router.get(
  '/activity-logs', 
  verifyAdminPassword, 
  activityLogQueryValidator, 
  handleValidationErrors, 
  async (req, res) => {
    try {
      const filters = {
        adminRole: req.query.adminRole,
        action: req.query.action,
        dateFrom: req.query.dateFrom,
        dateTo: req.query.dateTo,
        search: req.query.search
      };
      
      const pagination = {
        page: parseInt(req.query.page) || 1,
        limit: parseInt(req.query.limit) || 50
      };
      
      const result = await adminService.getActivityLogs(filters, pagination);
      
      // Map to response DTOs (hide sensitive data)
      const responseDtos = result.logs.map(log => new ActivityLogResponseDTO(log));
      
      res.json({
        success: true,
        data: responseDtos,
        pagination: result.pagination
      });
    } catch (error) {
      logger.error('Error in get activity logs endpoint', { error: error.message });
      res.status(500).json({
        success: false,
        message: 'Failed to fetch activity logs'
      });
    }
  }
);

// GET /api/admin/activity-logs/stats - Get activity log statistics
router.get('/activity-logs/stats', verifyAdminPassword, async (req, res) => {
  try {
    const stats = await adminService.getActivityLogStats();
    
    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    logger.error('Error in get activity log stats endpoint', { error: error.message });
    res.status(500).json({
      success: false,
      message: 'Failed to fetch activity log statistics'
    });
  }
});

// GET /api/admin/archived - Get archived suggestions
router.get(
  '/archived', 
  verifyAdminPassword, 
  paginationValidator, 
  handleValidationErrors, 
  async (req, res) => {
    try {
      const pagination = {
        page: parseInt(req.query.page) || 1,
        limit: parseInt(req.query.limit) || 20
      };
      
      const result = await suggestionService.getArchivedSuggestions(pagination);
      
      const responseDtos = result.suggestions.map(s => new SuggestionResponseDTO(s));
      
      res.json({
        success: true,
        data: responseDtos,
        pagination: result.pagination
      });
    } catch (error) {
      logger.error('Error in get archived suggestions endpoint', { error: error.message });
      res.status(500).json({
        success: false,
        message: 'Failed to fetch archived suggestions'
      });
    }
  }
);

// GET /api/admin/activity-logs/deprecated-count - Get count of logs with deprecated roles
router.get(
  '/activity-logs/deprecated-count', 
  verifyAdminPassword, 
  requireDeveloperRole, 
  async (req, res) => {
    try {
      const result = await adminService.getDeprecatedLogsCount();
      
      res.json({
        success: true,
        count: result.count,
        deprecatedRoles: result.deprecatedRoles
      });
    } catch (error) {
      logger.error('Error in get deprecated logs count endpoint', { error: error.message });
      res.status(500).json({
        success: false,
        message: 'Failed to count deprecated logs'
      });
    }
  }
);

// DELETE /api/admin/activity-logs/cleanup - Remove old logs with deprecated roles
router.delete(
  '/activity-logs/cleanup', 
  verifyAdminPassword, 
  requireDeveloperRole, 
  async (req, res) => {
    try {
      const deletedCount = await adminService.cleanupDeprecatedLogs();
      
      res.json({
        success: true,
        message: deletedCount > 0 
          ? `Cleaned up ${deletedCount} old activity logs`
          : 'No deprecated logs found to clean up',
        deletedCount
      });
    } catch (error) {
      logger.error('Error in cleanup deprecated logs endpoint', { error: error.message });
      res.status(500).json({
        success: false,
        message: 'Failed to clean up activity logs'
      });
    }
  }
);

// ==========================================
// ADMIN SETTINGS & TWO-FACTOR AUTH (2FA) ROUTES
// ==========================================

// GET /api/admin/settings - Fetch officer preferences, 2FA status, and trusted devices
router.get('/settings', verifyAdminPassword, async (req, res) => {
  try {
    const email = req.adminInfo?.email;
    if (!email) {
      return res.status(400).json({ success: false, message: 'Officer email not found on session' });
    }
    const status = await twoFactorService.getStatus(email, req);
    res.json({ success: true, data: status });
  } catch (error) {
    logger.error('Error fetching admin settings', { error: error.message });
    res.status(500).json({ success: false, message: 'Failed to load admin settings' });
  }
});

// PUT /api/admin/settings/preferences - Save Sound & Appearance preferences
router.put('/settings/preferences', verifyAdminPassword, async (req, res) => {
  try {
    const email = req.adminInfo?.email;
    if (!email) {
      return res.status(400).json({ success: false, message: 'Officer email not found on session' });
    }
    const { soundEnabled, darkMode } = req.body || {};
    const preferences = await twoFactorService.updatePreferences(email, { soundEnabled, darkMode });
    res.json({ success: true, data: preferences });
  } catch (error) {
    logger.error('Error updating admin preferences', { error: error.message });
    res.status(500).json({ success: false, message: 'Failed to save preferences' });
  }
});

// POST /api/admin/2fa/totp/setup - Start Google Authenticator setup (returns QR + manual secret)
router.post('/2fa/totp/setup', verifyAdminPassword, async (req, res) => {
  try {
    const email = req.adminInfo?.email;
    if (!email) {
      return res.status(400).json({ success: false, message: 'Officer email is required for 2FA setup' });
    }
    const setupData = await twoFactorService.startTotpSetup(email);
    res.json({ success: true, data: setupData });
  } catch (error) {
    logger.error('Error starting TOTP setup', { error: error.message });
    res.status(500).json({ success: false, message: 'Failed to generate authenticator QR code' });
  }
});

// POST /api/admin/2fa/totp/verify-setup - Verify first 6-digit code & activate Google Authenticator 2FA
router.post('/2fa/totp/verify-setup', verifyAdminPassword, async (req, res) => {
  try {
    const email = req.adminInfo?.email;
    const { code } = req.body || {};
    if (!code) {
      return res.status(400).json({ success: false, message: 'Enter the 6-digit code from your authenticator app' });
    }

    const result = await twoFactorService.confirmTotpSetup(email, code, req);
    if (!result.success) {
      return res.status(400).json(result);
    }

    await adminService.logActivity(req, '2fa_enabled', { details: { method: 'totp' } });
    res.json({
      success: true,
      message: 'Google Authenticator 2FA enabled successfully',
      data: {
        method: result.method,
        backupCodes: result.backupCodes,
        twoFactorToken: result.twoFactorToken
      }
    });
  } catch (error) {
    logger.error('Error verifying TOTP setup', { error: error.message });
    res.status(500).json({ success: false, message: 'Failed to verify authenticator setup' });
  }
});

// POST /api/admin/2fa/email/send-setup-otp - Send 6-digit setup OTP to officer's Gmail
router.post('/2fa/email/send-setup-otp', verifyAdminPassword, async (req, res) => {
  try {
    const email = req.adminInfo?.email;
    const officerName = req.adminInfo?.name || req.adminInfo?.label;
    const result = await twoFactorService.sendEmailOtp(email, officerName, 'setup');
    if (!result.success) {
      const status = result.code === 'COOLDOWN' ? 429 : (result.code === 'SMTP_NOT_CONFIGURED' ? 503 : 400);
      return res.status(status).json(result);
    }
    res.json({
      success: true,
      message: `Verification code sent to ${result.emailMasked}`,
      data: result
    });
  } catch (error) {
    logger.error('Error sending Gmail setup OTP', { error: error.message });
    res.status(500).json({ success: false, message: 'Failed to send Gmail verification code' });
  }
});

// POST /api/admin/2fa/email/verify-setup - Verify Gmail OTP & activate Email OTP 2FA
router.post('/2fa/email/verify-setup', verifyAdminPassword, async (req, res) => {
  try {
    const email = req.adminInfo?.email;
    const { code } = req.body || {};
    if (!code) {
      return res.status(400).json({ success: false, message: 'Enter the 6-digit code sent to your Gmail' });
    }

    const result = await twoFactorService.confirmEmailOtpSetup(email, code, req);
    if (!result.success) {
      return res.status(400).json(result);
    }

    await adminService.logActivity(req, '2fa_enabled', { details: { method: 'email_otp' } });
    res.json({
      success: true,
      message: 'Gmail OTP 2FA enabled successfully',
      data: {
        method: result.method,
        backupCodes: result.backupCodes,
        twoFactorToken: result.twoFactorToken
      }
    });
  } catch (error) {
    logger.error('Error verifying Gmail OTP setup', { error: error.message });
    res.status(500).json({ success: false, message: 'Failed to verify Gmail OTP setup' });
  }
});

// POST /api/admin/2fa/send-otp - Send Gmail OTP for login challenge, disable, or regenerate
router.post('/2fa/send-otp', verifyAdminIdentity, async (req, res) => {
  try {
    const email = req.adminInfo?.email;
    const officerName = req.adminInfo?.name || req.adminInfo?.label;
    const allowedPurposes = ['login', 'disable', 'regenerate'];
    const purpose = allowedPurposes.includes(req.body?.purpose) ? req.body.purpose : 'login';

    const security = await twoFactorService.findSecurity(email);
    if (!security?.twoFactorEnabled || security.twoFactorMethod !== 'email_otp') {
      return res.status(400).json({
        success: false,
        message: 'Gmail OTP is not the active 2FA method on this account'
      });
    }

    const result = await twoFactorService.sendEmailOtp(email, officerName, purpose);
    if (!result.success) {
      const status = result.code === 'COOLDOWN' ? 429 : (result.code === 'SMTP_NOT_CONFIGURED' ? 503 : 400);
      return res.status(status).json(result);
    }

    res.json({
      success: true,
      message: `6-digit security code sent to ${result.emailMasked}`,
      data: result
    });
  } catch (error) {
    logger.error('Error sending admin 2FA OTP', { error: error.message });
    res.status(500).json({ success: false, message: 'Failed to send verification code' });
  }
});

// POST /api/admin/2fa/verify - Complete sign-in 2FA challenge (+ optional 7-day device trust)
router.post('/2fa/verify', verifyAdminIdentity, async (req, res) => {
  try {
    const email = req.adminInfo?.email;
    const { code, trustDevice = false } = req.body || {};
    if (!code) {
      return res.status(400).json({ success: false, message: 'Enter your 6-digit verification code or backup code' });
    }

    const result = await twoFactorService.verifyChallenge(
      email,
      {
        code,
        trustDevice: Boolean(trustDevice),
        userAgent: req.headers['user-agent'] || ''
      },
      req
    );

    if (!result.success) {
      return res.status(401).json(result);
    }

    await adminService.logActivity(req, '2fa_verified', {
      details: {
        trustDevice: Boolean(trustDevice),
        usedBackupCode: Boolean(result.usedBackupCode)
      }
    });

    res.json({
      success: true,
      message: result.usedBackupCode
        ? `Verified using a recovery backup code (${result.backupCodesRemaining} remaining)`
        : 'Two-factor verification successful',
      data: {
        twoFactorToken: result.twoFactorToken,
        trustedDeviceToken: result.trustedDeviceToken,
        usedBackupCode: result.usedBackupCode,
        backupCodesRemaining: result.backupCodesRemaining
      }
    });
  } catch (error) {
    logger.error('Error verifying 2FA challenge', { error: error.message });
    res.status(500).json({ success: false, message: 'Failed to verify two-factor code' });
  }
});

// POST /api/admin/2fa/backup-codes/regenerate - Replace recovery backup codes
router.post('/2fa/backup-codes/regenerate', verifyAdminPassword, async (req, res) => {
  try {
    const email = req.adminInfo?.email;
    const { code } = req.body || {};
    if (!code) {
      return res.status(400).json({ success: false, message: 'Enter a valid verification code to regenerate backup codes' });
    }

    const result = await twoFactorService.regenerateBackupCodes(email, code);
    if (!result.success) {
      return res.status(400).json(result);
    }

    res.json({
      success: true,
      message: 'Generated 8 new recovery backup codes',
      data: { backupCodes: result.backupCodes }
    });
  } catch (error) {
    logger.error('Error regenerating backup codes', { error: error.message });
    res.status(500).json({ success: false, message: 'Failed to regenerate backup codes' });
  }
});

// POST /api/admin/2fa/disable - Disable 2FA (requires live code or backup code)
router.post('/2fa/disable', verifyAdminPassword, async (req, res) => {
  try {
    const email = req.adminInfo?.email;
    const { code } = req.body || {};
    if (!code) {
      return res.status(400).json({ success: false, message: 'Enter your current 2FA code or a backup code to disable 2FA' });
    }

    const result = await twoFactorService.disableTwoFactor(email, code, req);
    if (!result.success) {
      return res.status(400).json(result);
    }

    await adminService.logActivity(req, '2fa_disabled', {});
    res.json({
      success: true,
      message: 'Two-factor authentication has been disabled'
    });
  } catch (error) {
    logger.error('Error disabling 2FA', { error: error.message });
    res.status(500).json({ success: false, message: 'Failed to disable two-factor authentication' });
  }
});

// DELETE /api/admin/2fa/trusted-devices/:deviceId? - Revoke one or all trusted devices
router.delete('/2fa/trusted-devices/:deviceId?', verifyAdminPassword, async (req, res) => {
  try {
    const email = req.adminInfo?.email;
    const deviceId = req.params.deviceId || null;
    const result = await twoFactorService.revokeTrustedDevices(email, deviceId);

    await adminService.logActivity(req, '2fa_devices_revoked', {
      details: { deviceId: deviceId || 'all', revokedCount: result.revokedCount }
    });

    res.json({
      success: true,
      message: deviceId
        ? 'Trusted device removed'
        : `Revoked ${result.revokedCount} trusted device${result.revokedCount === 1 ? '' : 's'}`,
      data: result
    });
  } catch (error) {
    logger.error('Error revoking trusted devices', { error: error.message });
    res.status(500).json({ success: false, message: 'Failed to revoke trusted devices' });
  }
});

export default router;
