package com.rankfirst.ats.seed;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.rankfirst.ats.entity.ResumeTemplate;
import com.rankfirst.ats.entity.RoleGuide;
import com.rankfirst.ats.repository.ResumeTemplateRepository;
import com.rankfirst.ats.repository.RoleGuideRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

@Component
@RequiredArgsConstructor
public class DataSeeder implements CommandLineRunner {

    private final ResumeTemplateRepository templateRepository;
    private final RoleGuideRepository roleGuideRepository;
    private final ObjectMapper objectMapper;
    private final JdbcTemplate jdbcTemplate;

    @Override
    public void run(String... args) throws Exception {
        ensureEncryptedPhoneColumnCapacity();
        seed100Templates();
        seed12RoleGuides();
    }

    private void ensureEncryptedPhoneColumnCapacity() {
        try {
            jdbcTemplate.execute("ALTER TABLE master_profiles MODIFY COLUMN phone VARCHAR(512)");
        } catch (Exception ignored) {
        }
        try {
            jdbcTemplate.execute("ALTER TABLE master_profiles ALTER COLUMN phone TYPE VARCHAR(512)");
        } catch (Exception ignored) {
        }
    }

    private void seed100Templates() {
        templateRepository.findByTemplateCode("TPL-95").ifPresent(t -> {
            if (!"2027 LLM Semantic Top".equals(t.getName())) {
                t.setName("2027 LLM Semantic Top");
                templateRepository.save(t);
            }
        });
        if (templateRepository.count() >= 100) return;

        String[] categories = {
                "Fresher & Campus Placement Classics",
                "FAANG & Product SDE Minimalist",
                "Executive & Experienced Professional",
                "Data, AI & Analytics Precision",
                "Modern Tech Typography (Serif & Sans-Serif ATS Safe)",
                "International & European/US Standard 1-Page & 2-Page",
                "Cloud, DevOps & Cybersecurity Architecture",
                "Product Management, FinTech & Consulting",
                "Academic, Research, PhD & Patent CV",
                "ATS Speed-Scan Ultra-Minimalist & #1 Priority"
        };

        String[][] namesByCat = {
                {"IIT/NIT Placement Standard", "Campus Fresher Linear", "GradHire Crisp", "University Honors", "FirstJob ATS Clean", "TechFresher Classic", "Entry SDE Blueprint", "Scholarly Single-Column", "Campus Drive Pro"},
                {"FAANG SweMinimal", "L4/L5 Product Core", "Staff Engineer Clean", "Silicon Valley Mono", "BigTech High-Density", "Systems Architect Pro", "Backend Focus Elite", "FullStack Impact", "Principal Eng Linear"},
                {"C-Suite Executive Brief", "VP Engineering Standard", "Director Impact Ledger", "Senior Lead Chronicle", "Principal Consultant", "Enterprise Delivery", "Management Track Pro", "Strategy & Ops Executive", "Boardroom Serif"},
                {"Data Science Precision", "ML Engineer Matrix", "Analytics & BI Clean", "Quant Researcher", "AI Platform Architect", "DataOps Pipeline", "NLP & LLM Specialist", "Business Intelligence Pro", "Statistical Modeler"},
                {"Source Sans Executive", "Merriweather Editorial", "IBM Plex Technical", "Lora Academic Clean", "Roboto Crisp Grid", "Inter Modern ATS", "Georgia Classic Tech", "Helvetica Swiss Clean", "JetBrains Accent Pro"},
                {"US Letter 1-Page Strict", "US Letter 2-Page Full", "EU Europass Clean ATS", "UK CV Standard", "Germany Tech Linear", "Canada Express ATS", "Australia Skilled Pro", "Singapore FinTech Clean", "Global Remote Universal"},
                {"Kubernetes & SRE Blueprint", "AWS Cloud Architect", "Zero-Trust SecOps Pro", "Platform Engineering Core", "Terraform IaC Linear", "DevSecOps Compliance", "SOC Analyst Precision", "Multi-Cloud Lead", "Linux Systems Internals", "Observability & Reliability", "Network Security Elite", "CI/CD Release Master"},
                {"PM Discovery & Scale", "FinTech Quant & Risk", "McKinsey-Style Consulting", "Growth PM Funnel", "B2B SaaS Strategy", "Agile Product Owner", "Technical PM Bridge", "Venture & M&A Analyst", "Revenue Operations Pro", "Enterprise Solutions Arch", "Banking & Capital Clean", "Product Metrics Ledger"},
                {"MIT/Stanford Research CV", "PhD Dissertation Scholar", "IEEE Publication Standard", "Bioinformatics & Lab CV", "AI Lab Fellow", "Patent & IP Portfolio", "Postdoc Grant Dossier", "University Faculty Track", "R&D Scientist Linear", "Applied Research Intern", "STEM Fellowship Crisp"},
                {"Workday #1 Priority", "Greenhouse Fast-Parse", "iCIMS Zero-Friction", "Oracle Taleo Fortress", "Lever Recruiter 6-Sec", "2027 LLM Semantic Top", "Plain-Ink Ultra Crisp", "High-Signal Density", "Zero-Noise Linear", "Priority-1 Keyword Core", "RankFirst Apex 100"}
        };

        String[] fonts = {"Source Sans 3", "Inter", "IBM Plex Sans", "Merriweather", "Lora", "Roboto"};
        String[] colors = {"#1E293B", "#4F46E5", "#0F766E", "#1D4ED8", "#334155", "#0369A1", "#4338CA", "#047857", "#1E3A8A", "#881337", "#0F172A", "#3730A3"};
        String[] dividers = {"solid", "subtle", "double", "dashed"};
        String[] densities = {"compact", "balanced", "spacious"};

        List<ResumeTemplate> toSave = new ArrayList<>();
        int codeNum = 1;
        for (int c = 0; c < categories.length; c++) {
            for (int i = 0; i < namesByCat[c].length; i++) {
                String code = String.format("TPL-%02d", codeNum);
                if (templateRepository.findByTemplateCode(code).isEmpty()) {
                    String font = fonts[(codeNum - 1) % fonts.length];
                    String color = colors[(codeNum - 1) % colors.length];
                    String headerAlign = (codeNum % 2 == 1) ? "left" : "center";
                    String divider = dividers[(codeNum - 1) % dividers.length];
                    String density = densities[(codeNum - 1) % densities.length];
                    int atsGuarantee = (c >= 9 || i % 3 == 0) ? 100 : (i % 2 == 0 ? 99 : 98);
                    boolean featured = (i == 0 || c == 9 && i < 3);

                    String layoutJson = String.format(
                            "{\"columns\":1,\"tables\":false,\"headerAlign\":\"%s\",\"dividerStyle\":\"%s\",\"density\":\"%s\",\"sectionHeaderCase\":\"%s\"}",
                            headerAlign,
                            divider,
                            density,
                            (codeNum % 3 == 0 ? "title" : "upper")
                    );

                    String desc = String.format(
                            "%s pattern (%s, %s header, %s density) — 100%% single-column, table-free ATS structure tuned for #1 priority ranking.",
                            categories[c], font, headerAlign, density
                    );

                    toSave.add(ResumeTemplate.builder()
                            .templateCode(code)
                            .name(namesByCat[c][i])
                            .category(categories[c])
                            .description(desc)
                            .atsScoreGuarantee(atsGuarantee)
                            .fontFamily(font)
                            .accentColor(color)
                            .layoutConfigJson(layoutJson)
                            .isFeatured(featured)
                            .build());
                }
                codeNum++;
            }
        }
        if (!toSave.isEmpty()) {
            templateRepository.saveAll(toSave);
        }
    }

    private void seed12RoleGuides() throws Exception {
        if (roleGuideRepository.count() >= 12) return;
        roleGuideRepository.deleteAll();

        List<RoleGuide> guides = List.of(
                guide("Java Full Stack Developer", "STUDENT_FRESHER",
                        List.of("SUMMARY", "TECHNICAL_SKILLS", "PROJECTS", "EXPERIENCE", "EDUCATION", "CERTIFICATIONS"),
                        List.of("Java 17+", "Spring Boot", "Spring Security", "Hibernate / JPA", "MySQL", "React", "RESTful APIs", "Docker", "Git", "JUnit"),
                        List.of("Engineered", "Architected", "Implemented", "Optimized", "Automated", "Containerized", "Deployed"),
                        List.of("Engineered a Spring Boot & React full-stack platform serving X+ concurrent users with sub-120ms API latency.",
                                "Implemented stateless JWT authentication and RBAC authorization using Spring Security, eliminating unauthorized access vectors.",
                                "Optimized MySQL queries with composite indexing and JPA fetch joins, reducing DB response time by 42%.")),
                guide("Software Development Engineer (SDE-1)", "STUDENT_FRESHER",
                        List.of("SUMMARY", "TECHNICAL_SKILLS", "PROJECTS", "EXPERIENCE", "EDUCATION", "ACHIEVEMENTS"),
                        List.of("Data Structures & Algorithms", "Java", "Python", "System Design", "RESTful APIs", "SQL", "Git", "Unit Testing", "Linux", "Microservices"),
                        List.of("Built", "Designed", "Reduced", "Scaled", "Refactored", "Accelerated", "Solved"),
                        List.of("Designed fault-tolerant RESTful services handling X requests/sec with 99.9% uptime.",
                                "Applied caching and optimal Data Structures & Algorithms to cut p95 response latency by 38%.")),
                guide("Data Analyst", "STUDENT_FRESHER",
                        List.of("SUMMARY", "TECHNICAL_SKILLS", "PROJECTS", "EXPERIENCE", "EDUCATION", "CERTIFICATIONS"),
                        List.of("SQL", "Python", "Power BI", "Tableau", "Excel", "Pandas", "Data Cleaning", "A/B Testing", "KPI Dashboards", "Statistical Analysis"),
                        List.of("Analyzed", "Visualized", "Automated", "Forecasted", "Cleaned", "Quantified", "Uncovered"),
                        List.of("Built executive Power BI / Tableau dashboards tracking 15+ KPIs across 250k+ rows, saving 8 hrs/week of manual reporting.",
                                "Wrote complex SQL window-function queries to identify cohort churn drivers, lifting retention by 11%.")),
                guide("Frontend React Developer", "EARLY_CAREER_1_3_YRS",
                        List.of("SUMMARY", "EXPERIENCE", "TECHNICAL_SKILLS", "PROJECTS", "EDUCATION"),
                        List.of("React", "TypeScript", "JavaScript", "Tailwind CSS", "Next.js", "RESTful APIs", "Redux / Zustand", "Web Performance", "Accessibility", "Jest"),
                        List.of("Crafted", "Optimized", "Modularized", "Eliminated", "Implemented", "Delivered"),
                        List.of("Optimized React bundle splitting and memoization, improving Lighthouse Performance from 68 to 97.",
                                "Built reusable TypeScript component library with 90%+ Jest test coverage, speeding feature delivery by 30%.")),
                guide("Cloud / DevOps Engineer", "EARLY_CAREER_1_3_YRS",
                        List.of("SUMMARY", "EXPERIENCE", "TECHNICAL_SKILLS", "PROJECTS", "CERTIFICATIONS", "EDUCATION"),
                        List.of("AWS", "Docker", "Kubernetes", "CI/CD", "Terraform", "Linux", "GitHub Actions", "Prometheus", "Grafana", "Networking"),
                        List.of("Automated", "Provisioned", "Containerized", "Orchestrated", "Hardened", "Reduced"),
                        List.of("Automated zero-downtime CI/CD pipelines on GitHub Actions & Kubernetes, cutting deployment time from 45m to 6m.",
                                "Containerized 12 microservices via Docker and AWS ECS, reducing cloud compute spend by 24%.")),
                guide("Product Manager", "EARLY_CAREER_1_3_YRS",
                        List.of("SUMMARY", "EXPERIENCE", "TECHNICAL_SKILLS", "PROJECTS", "EDUCATION", "ACHIEVEMENTS"),
                        List.of("Product Strategy", "Roadmapping", "A/B Testing", "SQL", "User Research", "PRDs", "Agile / Scrum", "Funnel Analytics", "Stakeholder Alignment"),
                        List.of("Spearheaded", "Launched", "Prioritized", "Increased", "Validated", "Aligned"),
                        List.of("Spearheaded checkout funnel redesign validated via A/B testing, increasing paid conversion by 14.5%.",
                                "Authored PRDs and aligned 3 cross-functional squads to ship core SaaS onboarding 3 weeks ahead of schedule.")),
                guide("Business Analyst", "STUDENT_FRESHER",
                        List.of("SUMMARY", "TECHNICAL_SKILLS", "PROJECTS", "EXPERIENCE", "EDUCATION", "CERTIFICATIONS"),
                        List.of("SQL", "Excel", "Power BI", "Requirements Gathering", "BRD / FRD", "BPMN", "Stakeholder Management", "JIRA", "Agile / Scrum"),
                        List.of("Elicited", "Mapped", "Modeled", "Streamlined", "Quantified", "Delivered"),
                        List.of("Translated stakeholder workflows into clear BRDs & user stories, cutting UAT defect leakage by 32%.",
                                "Analyzed operational bottlenecks using SQL and Power BI, identifying $120K in annual cost savings.")),
                guide("Machine Learning / AI Engineer", "EARLY_CAREER_1_3_YRS",
                        List.of("SUMMARY", "EXPERIENCE", "TECHNICAL_SKILLS", "PROJECTS", "EDUCATION"),
                        List.of("Python", "PyTorch", "TensorFlow", "Scikit-Learn", "LLM / Generative AI", "RAG", "LangChain", "Docker", "FastAPI", "SQL"),
                        List.of("Trained", "Fine-tuned", "Evaluated", "Deployed", "Benchmarked", "Accelerated"),
                        List.of("Built a Retrieval-Augmented Generation (RAG) LLM pipeline achieving 93% grounded answer accuracy with <900ms latency.",
                                "Trained and deployed Scikit-Learn / PyTorch inference APIs via FastAPI & Docker serving 50k+ predictions/day.")),
                guide("Python Backend Developer", "EARLY_CAREER_1_3_YRS",
                        List.of("SUMMARY", "EXPERIENCE", "TECHNICAL_SKILLS", "PROJECTS", "EDUCATION"),
                        List.of("Python", "FastAPI", "Django", "PostgreSQL", "Redis", "Docker", "RESTful APIs", "Celery", "Pytest", "AWS"),
                        List.of("Engineered", "Scaled", "Integrated", "Cached", "Refactored", "Automated"),
                        List.of("Engineered async FastAPI services backed by PostgreSQL & Redis caching, cutting p99 latency by 48%.",
                                "Built Pytest CI suites covering 92% of critical payment and webhook routes.")),
                guide("QA / SDET Automation Engineer", "EARLY_CAREER_1_3_YRS",
                        List.of("SUMMARY", "EXPERIENCE", "TECHNICAL_SKILLS", "PROJECTS", "EDUCATION"),
                        List.of("Java", "Selenium", "Playwright", "REST Assured", "JUnit", "TestNG", "CI/CD", "API Testing", "Postman", "SQL"),
                        List.of("Automated", "Validated", "Eliminated", "Integrated", "Benchmarked", "Reduced"),
                        List.of("Automated 320+ end-to-end UI and REST API regression tests in Playwright & Java, reducing manual QA cycles by 75%.",
                                "Integrated automated test gates into CI/CD pipelines, catching 95% of regressions pre-staging.")),
                guide("Cybersecurity Analyst", "EARLY_CAREER_1_3_YRS",
                        List.of("SUMMARY", "EXPERIENCE", "TECHNICAL_SKILLS", "PROJECTS", "CERTIFICATIONS", "EDUCATION"),
                        List.of("SIEM", "OWASP Top 10", "Network Security", "Linux", "Python", "Vulnerability Assessment", "IAM", "Incident Response", "SOC"),
                        List.of("Mitigated", "Investigated", "Hardened", "Audited", "Automated", "Detected"),
                        List.of("Triaged SIEM security alerts and automated Python log parsers, cutting mean-time-to-detect (MTTD) by 35%.",
                                "Conducted OWASP Top 10 assessments across 10+ web APIs, remediating critical auth & injection flaws.")),
                guide("Mobile App Developer", "STUDENT_FRESHER",
                        List.of("SUMMARY", "TECHNICAL_SKILLS", "PROJECTS", "EXPERIENCE", "EDUCATION"),
                        List.of("React Native", "Flutter", "TypeScript", "RESTful APIs", "Firebase", "State Management", "Offline Sync", "CI/CD", "Git"),
                        List.of("Built", "Published", "Optimized", "Integrated", "Reduced", "Designed"),
                        List.of("Built cross-platform React Native / Flutter apps with offline-first sync, sustaining 4.8+ store rating.",
                                "Reduced cold-start app launch time by 40% via lazy bundle loading and image caching."))
        );

        roleGuideRepository.saveAll(guides);
    }

    private RoleGuide guide(String name, String level, List<String> order, List<String> keywords, List<String> verbs, List<String> bullets) throws Exception {
        return RoleGuide.builder()
                .roleName(name)
                .experienceLevel(level)
                .recommendedSectionOrderJson(objectMapper.writeValueAsString(order))
                .mustHaveKeywordsJson(objectMapper.writeValueAsString(keywords))
                .actionVerbsJson(objectMapper.writeValueAsString(verbs))
                .bulletTemplatesJson(objectMapper.writeValueAsString(bullets))
                .build();
    }
}
