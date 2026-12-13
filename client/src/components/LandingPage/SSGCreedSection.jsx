import React, { useRef } from 'react';
import {
  motion,
  useScroll,
  useSpring,
  useTransform,
  useReducedMotion
} from 'framer-motion';
import { SSG_CREED } from '../../config/landingContent';

/**
 * Scroll-scrubbed masked word rise for the Latin SSG Motto.
 * Calls hooks deterministically at component top-level.
 */
const MottoWord = ({ word, progress, range, isAccent }) => {
  const y = useTransform(progress, range, ['115%', '0%']);
  const opacity = useTransform(progress, range, [0, 1]);

  return (
    <span className="creed-word-mask">
      <motion.span
        className={`creed-motto-word ${isAccent ? 'is-accent' : ''}`}
        style={{ y, opacity }}
      >
        {word}
      </motion.span>
    </span>
  );
};

/**
 * Word-by-word scroll illumination unit for the SSG Tagline.
 * Animates only GPU-composited properties (opacity & translateY).
 */
const TaglineWord = ({ word, progress, range, isAccent }) => {
  const opacity = useTransform(progress, range, [0.14, 1]);
  const y = useTransform(progress, range, [16, 0]);

  return (
    <motion.span
      className={`creed-word ${isAccent ? 'serif-accent is-accent' : ''}`}
      style={{ opacity, y }}
    >
      {word}
    </motion.span>
  );
};

const CreedStatic = () => (
  <section id="ssg-creed" className="section-creed-static" aria-label="SSG Motto and Tagline">
    <div className="landing-container creed-static-inner">
      <div className="creed-static-grid">
        <div className="creed-static-block">
          <span className="creed-act-kicker">{SSG_CREED.motto.subtitle}</span>
          <h2 className="creed-motto-latin">
            <span>Ducere </span>
            <span className="is-accent">non</span>
            <span> ducor</span>
          </h2>
          <div className="creed-motto-rule" aria-hidden="true" />
          <p className="creed-motto-translation">{SSG_CREED.motto.translation}</p>
        </div>

        <div className="creed-static-block">
          <span className="creed-act-kicker">{SSG_CREED.tagline.subtitle}</span>
          <blockquote className="creed-tagline-static-quote">
            <span>For the Students,</span>
            <span>By the Students,</span>
            <span>
              <em className="serif-accent">Always</em> for the <em className="serif-accent">Students.</em>
            </span>
          </blockquote>
        </div>
      </div>
    </div>
  </section>
);

const CreedKinetic = () => {
  const sectionRef = useRef(null);

  // Offset starts once #ssg-creed reaches the top 25% of the viewport so nothing peeks prematurely below the Hero
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start 0.25', 'end end']
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 24,
    mass: 0.25
  });

  // Seamless atmospheric reveal (concealed at 0 until scrolled into the stage)
  const atmosphereOpacity = useTransform(smoothProgress, [0, 0.04, 0.16, 0.88, 0.98], [0, 0, 1, 1, 0]);
  const glowScale = useTransform(smoothProgress, [0, 0.22, 0.52, 1], [0.65, 1, 1.15, 0.9]);
  const glowOpacity = useTransform(smoothProgress, [0, 0.04, 0.18, 0.5, 0.9, 1], [0, 0, 0.78, 1, 0.72, 0]);
  const watermarkTopX = useTransform(smoothProgress, [0, 1], ['4%', '-14%']);
  const watermarkBottomX = useTransform(smoothProgress, [0, 1], ['-14%', '4%']);

  // Act 1: Latin Maxim / Motto (0.03 -> 0.50) with surprise bloom & film-edit cross-cut
  const act1Opacity = useTransform(smoothProgress, [0, 0.03, 0.13, 0.4, 0.5], [0, 0, 1, 1, 0]);
  const act1Scale = useTransform(smoothProgress, [0.03, 0.15, 0.4, 0.5], [0.93, 1, 1, 0.94]);
  const act1Y = useTransform(smoothProgress, [0.03, 0.15, 0.4, 0.5], [28, 0, 0, -34]);
  const act1Filter = useTransform(smoothProgress, [0.03, 0.14, 0.4, 0.5], ['blur(8px)', 'blur(0px)', 'blur(0px)', 'blur(8px)']);
  const mottoKickerOpacity = useTransform(smoothProgress, [0, 0.04, 0.13], [0, 0, 1]);
  const mottoKickerY = useTransform(smoothProgress, [0.04, 0.13], [14, 0]);
  const mottoRuleScaleX = useTransform(smoothProgress, [0.2, 0.31], [0, 1]);
  const translationOpacity = useTransform(smoothProgress, [0.23, 0.34], [0, 1]);
  const translationY = useTransform(smoothProgress, [0.23, 0.34], [14, 0]);
  const translationTracking = useTransform(smoothProgress, [0.23, 0.34], ['0.22em', '0.12em']);

  // Act 2: Our Mandate / Tagline (0.45 -> 1.00)
  const act2Opacity = useTransform(smoothProgress, [0.45, 0.54, 1], [0, 1, 1]);
  const act2Y = useTransform(smoothProgress, [0.45, 0.56], [28, 0]);
  const act2Scale = useTransform(smoothProgress, [0.45, 0.56], [0.97, 1]);
  const act2Filter = useTransform(smoothProgress, [0.45, 0.54], ['blur(6px)', 'blur(0px)']);
  const taglineKickerOpacity = useTransform(smoothProgress, [0.47, 0.56], [0, 1]);
  const taglineKickerY = useTransform(smoothProgress, [0.47, 0.56], [10, 0]);

  // Subtle alternating line drift
  const line1X = useTransform(smoothProgress, [0.48, 0.72], [-18, 0]);
  const line2X = useTransform(smoothProgress, [0.53, 0.77], [18, 0]);
  const line3X = useTransform(smoothProgress, [0.58, 0.82], [-12, 0]);
  const lineTransforms = [line1X, line2X, line3X];

  let globalWordIndex = 0;

  return (
    <section
      id="ssg-creed"
      ref={sectionRef}
      className="section-creed-stage"
      aria-label="SSG Motto and Tagline"
    >
      <div className="creed-sticky-frame">
        {/* Ambient radial crimson aura */}
        <motion.div
          className="creed-bg-glow"
          style={{ scale: glowScale, opacity: glowOpacity }}
          aria-hidden="true"
        />

        {/* Subtle editorial grid rule background */}
        <motion.div
          className="creed-grid-lines"
          style={{ opacity: atmosphereOpacity }}
          aria-hidden="true"
        />

        {/* Opposing parallax ghost typography watermarks */}
        <motion.div
          className="creed-watermark-layer"
          style={{ opacity: atmosphereOpacity }}
          aria-hidden="true"
        >
          <motion.div className="creed-watermark-track track-top" style={{ x: watermarkTopX }}>
            <span>DUCERE NON DUCOR · DUCERE NON DUCOR · DUCERE NON DUCOR ·</span>
          </motion.div>
          <motion.div className="creed-watermark-track track-bottom" style={{ x: watermarkBottomX }}>
            <span>FOR THE STUDENTS · BY THE STUDENTS · ALWAYS FOR THE STUDENTS ·</span>
          </motion.div>
        </motion.div>

        {/* Center Narrative Stage */}
        <div className="landing-container creed-stage-center">
          {/* ACT 1: LATIN MAXIM */}
          <motion.div
            className="creed-act creed-act-motto"
            style={{
              opacity: act1Opacity,
              scale: act1Scale,
              y: act1Y,
              filter: act1Filter
            }}
          >
            <motion.span
              className="creed-act-kicker"
              style={{ opacity: mottoKickerOpacity, y: mottoKickerY }}
            >
              {SSG_CREED.motto.subtitle}
            </motion.span>

            <h2 className="creed-motto-latin">
              {SSG_CREED.motto.latinWords.map((word, idx) => {
                const start = 0.07 + idx * 0.05;
                const end = start + 0.1;
                return (
                  <MottoWord
                    key={word}
                    word={word}
                    progress={smoothProgress}
                    range={[start, end]}
                    isAccent={word.toLowerCase() === 'non'}
                  />
                );
              })}
            </h2>

            <motion.div
              className="creed-motto-rule"
              style={{ scaleX: mottoRuleScaleX }}
              aria-hidden="true"
            />

            <motion.p
              className="creed-motto-translation"
              style={{
                opacity: translationOpacity,
                y: translationY,
                letterSpacing: translationTracking
              }}
            >
              {SSG_CREED.motto.translation}
            </motion.p>
          </motion.div>

          {/* ACT 2: OUR MANDATE */}
          <motion.div
            className="creed-act creed-act-tagline"
            style={{
              opacity: act2Opacity,
              scale: act2Scale,
              y: act2Y,
              filter: act2Filter
            }}
          >
            <motion.span
              className="creed-act-kicker"
              style={{ opacity: taglineKickerOpacity, y: taglineKickerY }}
            >
              {SSG_CREED.tagline.subtitle}
            </motion.span>

            <blockquote className="creed-tagline-stack">
              {SSG_CREED.tagline.lines.map((line, lineIdx) => (
                <motion.span
                  key={line.words.join('-')}
                  className={`creed-tagline-line ${lineIdx === 2 ? 'is-final-line' : ''}`}
                  style={{ x: lineTransforms[lineIdx] }}
                >
                  {line.words.map((word) => {
                    const idx = globalWordIndex;
                    globalWordIndex += 1;
                    const start = 0.52 + idx * 0.026;
                    const end = start + 0.086;
                    return (
                      <TaglineWord
                        key={`${lineIdx}-${word}-${idx}`}
                        word={word}
                        progress={smoothProgress}
                        range={[start, end]}
                        isAccent={line.accentWords.includes(word)}
                      />
                    );
                  })}
                </motion.span>
              ))}
            </blockquote>
          </motion.div>
        </div>

        {/* Ultra-minimal bottom scrub progress indicator */}
        <motion.div
          className="creed-bottom-progress"
          style={{ opacity: atmosphereOpacity }}
          aria-hidden="true"
        >
          <div className="creed-progress-track">
            <motion.div className="creed-progress-fill" style={{ scaleX: smoothProgress }} />
          </div>
        </motion.div>
      </div>
    </section>
  );
};

const SSGCreedSection = () => {
  const prefersReducedMotion = useReducedMotion();
  return prefersReducedMotion ? <CreedStatic /> : <CreedKinetic />;
};

export default SSGCreedSection;
