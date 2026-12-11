import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import HeadTracker from '../components/HeadTracker';
import './Home.css';

const skills = [
  'Python',
  'Java',
  'C#',
  'JavaScript',
  'Go',
  'React',
  'HTML & CSS',
  'PyQt5',
  'Makine Öğrenmesi',
  'Görüntü İşleme',
  'SQL',
  'Git & GitHub',
];

const ease = [0.22, 1, 0.36, 1];

const Home = () => {
  return (
    <section className="home-section">
      <div className="home-hero">
        <div className="container home-container">
          <motion.div
            className="home-content"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease }}
          >
            <h1 className="hero-title">
              <span className="hero-hello">Merhaba, ben</span>{' '}
              <motion.span
                className="hero-name"
                initial={{ opacity: 0, x: -24, rotate: -4 }}
                animate={{ opacity: 1, x: 0, rotate: -4 }}
                transition={{ duration: 1, delay: 0.15, ease }}
              >
                Sıla İspir
              </motion.span>
            </h1>
            <h2 className="home-subtitle">Bilgisayar Mühendisliği Öğrencisi</h2>
            <p className="home-description">
              Teknolojiye olan ilgim ve üretme tutkumla yazılım dünyasında kendime güçlü bir yol çizmeye çalışıyorum.
              Yeni şeyler öğrenmek, problemleri yaratıcı çözümlerle aşmak ve sürekli gelişmek benim hem hedefim
              hem de motivasyon kaynağım.
            </p>
            <div className="home-buttons">
              <Link to="/portfolio" className="btn btn-light">Projelerim</Link>
              <Link to="/contact" className="btn">İletişime Geç</Link>
            </div>
          </motion.div>

          <motion.div
            className="profile-container"
            initial={{ opacity: 0, y: 60 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.1, delay: 0.2, ease }}
          >
            <HeadTracker fallbackSrc="/images/sila-portrait.webp" alt="Sıla İspir illüstrasyonu" />
          </motion.div>
        </div>
      </div>

      <div className="home-skills-preview">
        <div className="skills-marquee">
          {[0, 1].map((copy) => (
            <div className="skills-tags" key={copy} aria-hidden={copy === 1 ? 'true' : undefined}>
              {skills.map((skill) => (
                <span className="skill-tag" key={skill}>{skill}</span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Home;
