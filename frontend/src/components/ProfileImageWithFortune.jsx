import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import Typewriter from 'typewriter-effect';

import crystalGif from '../assets/crash-bandicoot-crystal.gif';
import profilePic from '../assets/profile-landscape.png';
import proverbs from '../data/proverbs.txt?raw';

const FORTUNES = proverbs
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line.length > 0 && line.length <= 60)
  .map((line) => line.replace(/\s+([,.!?:;])/g, '$1'))
  .map((line) => line.charAt(0).toUpperCase() + line.slice(1));

const ProfileImageWithFortune = () => {
  const [phase, setPhase] = useState('idle'); // 'idle' | 'fortune' | 'crystal' | 'clearing'
  const [fortune, setFortune] = useState('');
  const [unusedFortunes, setUnusedFortunes] = useState(FORTUNES);

  const handleClick = () => {
    if (phase === 'fortune' || phase === 'clearing') return;
    const pool = unusedFortunes.length > 0 ? unusedFortunes : FORTUNES;
    const idx = Math.floor(Math.random() * pool.length);
    setFortune(pool[idx]);
    setUnusedFortunes(pool.filter((_, i) => i !== idx));
    if (phase === 'crystal') {
      // Let the crystal fade out over the photo, hold a beat, then reveal the paper
      setPhase('clearing');
      setTimeout(() => setPhase('fortune'), 500);
    } else {
      setPhase('fortune');
    }
  };

  return (
    <div
      className="profile-image-container"
      onClick={handleClick}
      style={{
        cursor: phase === 'idle' || phase === 'crystal' ? 'pointer' : 'default',
      }}
    >
      <img
        src={profilePic}
        alt="Profile"
        className="profile-image"
        draggable={false}
      />

      <AnimatePresence>
        {phase === 'fortune' && (
          <motion.div
            key="fortune"
            className="fortune-text"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
          >
            <div className="typewriter-wrapper">
              <Typewriter
                options={{ autoStart: true, delay: 45, cursor: '█' }}
                onInit={(typewriter) => {
                  typewriter
                    .pauseFor(600)
                    .typeString(fortune)
                    .pauseFor(1800)
                    .deleteAll(30)
                    .callFunction(() =>
                      setTimeout(() => setPhase('crystal'), 400)
                    )
                    .start();
                }}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.img
        src={crystalGif}
        alt="Crystal"
        className="crystal-overlay"
        initial={{ opacity: 0 }}
        animate={{ opacity: phase === 'crystal' ? 1 : 0 }}
        transition={{ duration: 0.5, delay: phase === 'crystal' ? 0.4 : 0 }}
      />
    </div>
  );
};

export default ProfileImageWithFortune;
