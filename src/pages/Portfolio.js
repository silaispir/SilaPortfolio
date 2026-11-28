import React, { useState } from "react";
import { FaGithub, FaExternalLinkAlt } from "react-icons/fa";
import { motion } from "framer-motion";
import "./Portfolio.css";

const Portfolio = () => {
    const [filter, setFilter] = useState("all");

    // Animasyon varyantları
    const pageVariants = {
        initial: {
            opacity: 0,
            y: 60,
        },
        in: {
            opacity: 1,
            y: 0,
        },
        out: {
            opacity: 0,
            y: -60,
        },
    };

    const pageTransition = {
        type: "tween",
        ease: "anticipate",
        duration: 0.6,
    };

    const containerVariants = {
        hidden: { opacity: 0 },
        visible: {
            opacity: 1,
            transition: {
                staggerChildren: 0.1,
            },
        },
    };

    const itemVariants = {
        hidden: { opacity: 0, y: 20 },
        visible: {
            opacity: 1,
            y: 0,
            transition: {
                duration: 0.5,
                ease: "easeOut",
            },
        },
    };

    const buttonVariants = {
        hover: {
            scale: 1.05,
            boxShadow: "0px 5px 10px rgba(0, 0, 0, 0.1)",
            transition: {
                duration: 0.2,
            },
        },
        tap: {
            scale: 0.95,
            boxShadow: "0px 2px 5px rgba(0, 0, 0, 0.1)",
        },
    };

    const projects = [
        {
            id: 1,
            title: "CryptoRisk AI – Bitirme Projesi",
            category: "ai",
            description:
                "Portföyün potansiyel kaybını ve en büyük değer düşüşünü hesaplayan risk paneli. Üç RSI/EMA stratejisini geçmiş verilerle karşılaştırırken işlemleri bir sonraki mumun açılış fiyatından simüle ediyor; komisyon ve fiyat kaymasını maliyete ekliyor.",
            tags: ["Python", "FastAPI", "Next.js", "scikit-learn"],
            githubLink: null,
            liveLink: null,
        },
        {
            id: 2,
            title: "Fatura Takip Sistemi",
            category: "desktop",
            description:
                "Fatura tutarını, son ödeme tarihini ve ödeme durumunu takip eden masaüstü uygulaması. Faturaları PDF olarak dışa aktarabiliyor.",
            tags: ["Python", "PyQt5", "SQLite"],
            githubLink: "https://github.com/silaispir/faturatakipsistemi",
            liveLink: null,
        },
        {
            id: 3,
            title: "Gerçek Zamanlı Renk Algılama",
            category: "design",
            description:
                "Canlı kamera görüntüsünü HSV renk uzayına dönüştürüp kırmızı, yeşil ve mavi bölgeleri ayrı maskelerle ayırarak sonuçları ekranda gösteriyor.",
            tags: ["Python", "OpenCV", "NumPy"],
            githubLink: "https://github.com/silaispir/opencvcolordetection",
            liveLink: null,
        },
        {
            id: 4,
            title: "PowerPoint Quiz",
            category: "web",
            description:
                "Sunum dosyalarının sürüklenip bırakılabildiği sınav arayüzü. Soru geçişleri, puan hesabı ve sınav sonunda yanıtların doğru seçeneklerle karşılaştırılması.",
            tags: ["React", "JavaScript"],
            githubLink: "https://github.com/silaispir/ppt-quiz-app",
            liveLink: "https://ppt-quiz-app.vercel.app",
        },
        {
            id: 5,
            title: "Soru Bankası ve Sınav Hazırlama",
            category: "desktop",
            description:
                "Açık uçlu ve çoktan seçmeli soruların kategorilere göre düzenlenebildiği soru bankası. Soruları JSON olarak kaydetme, yeniden açma ve PDF çıktısı alma.",
            tags: ["Python", "PyQt5", "ReportLab"],
            githubLink: "https://github.com/silaispir/gpquestionbank",
            liveLink: null,
        },
        {
            id: 6,
            title: "Kişisel Portföy Sitesi",
            category: "web",
            description:
                "Projelerimi, deneyimimi ve teknik becerilerimi sergileyen altı sayfalık portföy. Sayfa geçişleri React Router ile yönetiliyor, ortak gezinme bileşenleri tüm sayfalarda kullanılıyor.",
            tags: ["React", "React Router", "Framer Motion"],
            githubLink: "https://github.com/silaispir/SilaPortfolio",
            liveLink: "https://nodejsreactportfolio.vercel.app/",
        },
        {
            id: 7,
            title: "Adam Asmaca",
            category: "desktop",
            description: "C# ile geliştirilmiş klasik kelime tahmin oyunu.",
            tags: ["C#", ".NET", "Game Development"],
            githubLink: "https://github.com/silaispir/adamasmaca",
            liveLink: null,
        },
        {
            id: 8,
            title: "Todo List",
            category: "desktop",
            description: "Python ile geliştirilmiş görev yönetim uygulaması.",
            tags: ["Python", "Task Management"],
            githubLink: "https://github.com/silaispir/todolistpy",
            liveLink: null,
        },
        {
            id: 9,
            title: "Word Processor",
            category: "desktop",
            description: "Temel metin işleme özellikleri sunan uygulama.",
            tags: ["Python", "Text Processing"],
            githubLink: "https://github.com/silaispir/wordprocessor",
            liveLink: null,
        },
    ];

    const filteredProjects =
        filter === "all"
            ? projects
            : projects.filter((project) => project.category === filter);

    return (
        <motion.section
            className="portfolio-section"
            initial="initial"
            animate="in"
            exit="out"
            variants={pageVariants}
            transition={pageTransition}
        >
            <div className="container">
                <motion.h1
                    className="section-title"
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5 }}
                >
                    Neler Yaptım
                </motion.h1>

                <motion.div
                    className="portfolio-description"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.5, delay: 0.3 }}
                >
                    <p>
                        Aşağıda geliştirdiğim çeşitli projelerden bir seçki
                        bulabilirsiniz. Her proje, belirli bir sorunu çözmek
                        veya belirli bir kullanıcı deneyimini iyileştirmek
                        amacıyla oluşturuldu. Daha fazla bilgi için her projeye
                        tıklayabilir veya GitHub linkini ziyaret edebilirsiniz.
                    </p>
                </motion.div>

                <motion.div
                    className="portfolio-filters"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.4 }}
                >
                    <motion.button
                        className={filter === "all" ? "active" : ""}
                        onClick={() => setFilter("all")}
                        variants={buttonVariants}
                        whileHover="hover"
                        whileTap="tap"
                    >
                        Tümü
                    </motion.button>
                    <motion.button
                        className={filter === "web" ? "active" : ""}
                        onClick={() => setFilter("web")}
                        variants={buttonVariants}
                        whileHover="hover"
                        whileTap="tap"
                    >
                        Web Geliştirme
                    </motion.button>
                    <motion.button
                        className={filter === "desktop" ? "active" : ""}
                        onClick={() => setFilter("desktop")}
                        variants={buttonVariants}
                        whileHover="hover"
                        whileTap="tap"
                    >
                        Uygulamalar
                    </motion.button>
                    <motion.button
                        className={filter === "ai" ? "active" : ""}
                        onClick={() => setFilter("ai")}
                        variants={buttonVariants}
                        whileHover="hover"
                        whileTap="tap"
                    >
                        Yapay Zeka & Veri
                    </motion.button>
                    <motion.button
                        className={filter === "design" ? "active" : ""}
                        onClick={() => setFilter("design")}
                        variants={buttonVariants}
                        whileHover="hover"
                        whileTap="tap"
                    >
                        Görüntü İşleme
                    </motion.button>
                </motion.div>

                <motion.div
                    className="portfolio-grid"
                    variants={containerVariants}
                    initial="hidden"
                    animate="visible"
                >
                    {filteredProjects.map((project) => (
                        <motion.div
                            className="portfolio-item"
                            key={project.id}
                            variants={itemVariants}
                            whileHover={{
                                y: -10,
                                transition: { duration: 0.3 },
                            }}
                        >
                            <div className="portfolio-image">
                                {/* Proje resmi burada olacak */}
                                <div className="portfolio-image-placeholder"></div>
                                <div className="portfolio-overlay">
                                    <div className="portfolio-links">
                                        {project.githubLink && (
                                        <motion.a
                                            href={project.githubLink}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            aria-label="GitHub"
                                            whileHover={{ scale: 1.2 }}
                                            whileTap={{ scale: 0.9 }}
                                        >
                                            <FaGithub />
                                        </motion.a>
                                        )}
                                        {project.liveLink && (
                                        <motion.a
                                            href={project.liveLink}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            aria-label="Live Preview"
                                            whileHover={{ scale: 1.2 }}
                                            whileTap={{ scale: 0.9 }}
                                        >
                                            <FaExternalLinkAlt />
                                        </motion.a>
                                        )}
                                    </div>
                                </div>
                            </div>
                            <div className="portfolio-content">
                                <h3>{project.title}</h3>
                                <p>{project.description}</p>
                                <div className="portfolio-tags">
                                    {project.tags.map((tag, index) => (
                                        <motion.span
                                            key={index}
                                            whileHover={{
                                                backgroundColor: "#FF4D6D",
                                                color: "white",
                                                scale: 1.05,
                                            }}
                                        >
                                            {tag}
                                        </motion.span>
                                    ))}
                                </div>
                            </div>
                        </motion.div>
                    ))}
                </motion.div>
            </div>
        </motion.section>
    );
};

export default Portfolio;



