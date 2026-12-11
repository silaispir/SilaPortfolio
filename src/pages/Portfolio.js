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
                "Portföyün potansiyel kaybını ve en büyük değer düşüşünü hesaplayan bir risk paneli geliştiriyorum. Üç RSI/EMA stratejisini geçmiş verilerle karşılaştırırken işlemleri bir sonraki mumun açılış fiyatından simüle ettim, komisyonu ve fiyat kaymasını maliyete ekledim.",
            tags: ["Python", "FastAPI", "Next.js", "scikit-learn"],
            githubLink: null,
            liveLink: null,
        },
        {
            id: 2,
            title: "ArchForge AI – Mimari Simülasyon Platformu",
            category: "ai",
            description:
                "Yazılım mimarilerini çizip SimPy ile tekrarlanabilir iş yükleri altında simüle eden bir çalışma alanı geliştirdim. Kaos testleri, kapasite karşılaştırması ve AWS, Azure, Google Cloud bulut maliyet analizini ekledim.",
            tags: ["Python", "FastAPI", "React", "SimPy"],
            githubLink: "https://github.com/silaispir/ArchForge-AI",
            liveLink: "https://archforge-ai-seven.vercel.app",
        },
        {
            id: 3,
            title: "CodeMedic AI – Yazılım Güvenilirliği Platformu",
            category: "ai",
            description:
                "HTTP telemetrisi ve loglardan z-skoru ile anomali tespit edip olay açan bir MVP geliştirdim. Önerilen düzeltmeyi ağsız, ayrıcalıksız bir Docker konteynerinde regresyon testleriyle doğrulayıp, inceleyici onayından sonra GitHub'da taslak PR açan akışı kurdum.",
            tags: ["Python", "FastAPI", "Docker", "SQLite"],
            githubLink: "https://github.com/silaispir/codemedic-ai",
            liveLink: null,
        },
        {
            id: 4,
            title: "Risk Moon – CryptoRisk AI Masaüstü İstemcisi",
            category: "desktop",
            description:
                "Bitirme projemin FastAPI risk servisine bağlanan bir masaüstü widget'ı geliştirdim. Risk skorunu ay evresiyle görselleştirdim; SHAP açıklamalarını ve risk yükselince masaüstü bildirimini ekledim.",
            tags: ["Python", "PySide6", "httpx", "pytest"],
            githubLink: "https://github.com/silaispir/risk-moon",
            liveLink: null,
        },
        {
            id: 5,
            title: "Elle Piyano",
            category: "design",
            description:
                "Web kamerasıyla el hareketlerini algılayıp nota çalan bir tarayıcı uygulaması geliştirdim. Yüklenen şarkıdan YIN algoritmasıyla perde tespiti yaparak melodiyi otomatik olarak notaya çeviren özelliği ekledim.",
            tags: ["JavaScript", "MediaPipe", "Web Audio API"],
            githubLink: "https://github.com/silaispir/elle-piyano",
            liveLink: "https://elle-piyano.vercel.app/",
        },
        {
            id: 6,
            title: "El Hareketleriyle 3D Katedral",
            category: "design",
            description:
                "Kameradan el takibi yaparak 10 farklı hareketi tanıyan ve bunlarla Three.js ile prosedürel üretilen 3D bir katedralin ışıklarını, parçacık efektlerini ve vitray shader'ını kontrol eden bir uygulama geliştirdim.",
            tags: ["JavaScript", "MediaPipe", "Three.js"],
            githubLink: "https://github.com/silaispir/goruntuisleme",
            liveLink: "https://goruntuisleme-five.vercel.app/",
        },
        {
            id: 7,
            title: "Lunadoku – Mobil Bulmaca Oyunu",
            category: "web",
            description:
                "Telefona kurulabilen, çevrimdışı çalışan bir sudoku oyunu geliştirdim. 30 bölümü tek çözümlü üreten bir bulmaca üretici/çözücü ile yıldız, coin ve çıkartma ödül sistemi yazdım.",
            tags: ["JavaScript", "PWA"],
            githubLink: "https://github.com/silaispir/lunadoku",
            liveLink: "https://silaispir.github.io/lunadoku/",
        },
        {
            id: 8,
            title: "Fatura Takip Sistemi",
            category: "desktop",
            description:
                "Fatura tutarını, son ödeme tarihini ve ödeme durumunu takip eden bir masaüstü uygulaması geliştirdim. Faturaları PDF olarak dışa aktarma özelliğini ekledim.",
            tags: ["Python", "PyQt5", "SQLite"],
            githubLink: "https://github.com/silaispir/faturatakipsistemi",
            liveLink: null,
        },
        {
            id: 9,
            title: "Soru Bankası ve Sınav Hazırlama",
            category: "desktop",
            description:
                "Açık uçlu ve çoktan seçmeli soruların kategorilere göre düzenlenebildiği bir soru bankası geliştirdim. Soruları JSON olarak kaydetme, yeniden açma ve PDF çıktısı alma işlevlerini ekledim.",
            tags: ["Python", "PyQt5", "ReportLab"],
            githubLink: "https://github.com/silaispir/gpquestionbank",
            liveLink: null,
        },
        {
            id: 10,
            title: "Kişisel Portföy Sitesi",
            category: "web",
            description:
                "Projelerimi, deneyimimi ve teknik becerilerimi sergileyen altı sayfalık bir portföy geliştirdim. Sayfa geçişlerini React Router ile yönettim ve ortak gezinme bileşenlerini tüm sayfalarda kullandım.",
            tags: ["React", "React Router"],
            githubLink: "https://github.com/silaispir/SilaPortfolio",
            liveLink: "https://nodejsreactportfolio.vercel.app/",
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
                    className="section-title" data-kicker="Portfolyo"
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
                        Görüntü İşleme & 3D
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
                                                backgroundColor: "#E60A05",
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



