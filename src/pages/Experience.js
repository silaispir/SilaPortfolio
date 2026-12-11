import React from 'react';
import { motion } from 'framer-motion';
import { FaBriefcase, FaUsers } from 'react-icons/fa';
import './Experience.css';

const experiences = [
  {
    icon: FaBriefcase,
    date: 'Staj • 2. Dönem • 20 Gün (Yaz Stajı)',
    title: 'Meeapps',
    subtitle: 'Yazılım Stajyeri — İTÜ Teknokent, İstanbul',
    items: [
      'TRY paritelerinde arbitraj fırsatları ve spread yapısı analiz edildi',
      'Order book akışı incelenerek emir konumlandırma stratejileri geliştirildi',
      'Go ile piyasa verisi işleme ve strateji geliştirme çalışmaları yürütüldü',
    ],
  },
  {
    icon: FaBriefcase,
    date: 'Staj • 1. Dönem • 20 Gün (Yaz Stajı)',
    title: 'Meeapps',
    subtitle: 'Yazılım Stajyeri — İTÜ Teknokent, İstanbul',
    items: [
      'Borsa uygulamasına yönelik kullanıcı dokümantasyonu hazırlandı',
      'Ekip ile ortak proje geliştirme ve kod inceleme süreçlerine katılım sağlandı',
      'Teknokent ekosistemi ve startup ortamı hakkında pratik deneyim kazanıldı',
    ],
  },
  {
    icon: FaUsers,
    date: 'Topluluk • 1 Yıl (Gönüllü)',
    title: 'Misya Topluluğu',
    subtitle: 'Yazılım Görevlisi',
    items: [
      'Topluluk için yazılım çözümleri geliştirildi ve teknik altyapı yönetildi',
      'Ekip çalışması ve proje koordinasyonu konularında deneyim kazanıldı',
      'Topluluk üyelerine yönelik dijital araç ve platformların geliştirilmesine katkı sağlandı',
    ],
  },
];

const Experience = () => {
  return (
      <section className="experience-page">
        <div className="container">
          <motion.h1
              className="section-title" data-kicker="Deneyim"
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
          >
            Deneyimlerim
          </motion.h1>

          <motion.div
              className="experience-timeline"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.2 }}
          >
            {experiences.map((exp) => (
                <div className="experience-item" key={exp.date}>
                  <div className="experience-point">
                    <exp.icon />
                  </div>
                  <div className="experience-content">
                    <span className="experience-date">{exp.date}</span>
                    <h3 className="experience-title">{exp.title}</h3>
                    <h4 className="experience-subtitle">{exp.subtitle}</h4>
                    <ul className="experience-list">
                      {exp.items.map((item) => (
                          <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>
            ))}
          </motion.div>
        </div>
      </section>
  );
};

export default Experience;

