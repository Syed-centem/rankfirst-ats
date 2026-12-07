package com.rankfirst.ats.engine;

import com.rankfirst.ats.dto.EngineDtos;
import com.rankfirst.ats.dto.ResumeDtos;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Component
@RequiredArgsConstructor
public class ResumeRescueParser {

    private final DocumentTextExtractor extractor;

    private static final Pattern EMAIL_PATTERN = Pattern.compile("[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}");
    private static final Pattern PHONE_PATTERN = Pattern.compile("(?:\\+?\\d{1,3}[\\s.-]?)?(?:\\(?\\d{3,5}\\)?[\\s.-]?)?\\d{3,5}[\\s.-]?\\d{4}");
    private static final Pattern LINKEDIN_PATTERN = Pattern.compile("(?:https?://)?(?:www\\.)?linkedin\\.com/in/[a-zA-Z0-9_-]+/?", Pattern.CASE_INSENSITIVE);
    private static final Pattern GITHUB_PATTERN = Pattern.compile("(?:https?://)?(?:www\\.)?github\\.com/[a-zA-Z0-9_-]+/?", Pattern.CASE_INSENSITIVE);
    private static final Pattern METRIC_PATTERN = Pattern.compile("(\\d+(?:\\.\\d+)?%|\\d+x|\\$\\d+|₹\\d+|\\d+\\s*(?:ms|sec|users|requests|rps|k\\+|m\\+))", Pattern.CASE_INSENSITIVE);

    private static final List<String> KNOWN_TECH_SKILLS = List.of(
            "Java", "Spring Boot", "Spring Security", "Hibernate", "JPA", "MySQL", "PostgreSQL", "MongoDB", "Redis",
            "React", "TypeScript", "JavaScript", "HTML5", "CSS3", "Tailwind CSS", "Node.js", "Express", "Next.js",
            "Python", "FastAPI", "Django", "Flask", "Docker", "Kubernetes", "AWS", "Azure", "GCP", "CI/CD",
            "Git", "GitHub Actions", "Jenkins", "REST API", "GraphQL", "Microservices", "Kafka", "RabbitMQ",
            "JUnit", "Mockito", "Maven", "Gradle", "Linux", "SQL", "Power BI", "Tableau", "Pandas", "NumPy",
            "Scikit-Learn", "TensorFlow", "PyTorch", "LangChain", "C++", "Data Structures", "Algorithms"
    );

    public EngineDtos.RescueAuditResponse parseAndAudit(MultipartFile file) {
        DocumentTextExtractor.ExtractedDocument doc = extractor.extract(file);
        return auditRawText(doc.fileName(), doc.rawText(), doc.hasTablesInDocx(), doc.multiColumnSuspected());
    }

    public EngineDtos.RescueAuditResponse auditRawText(String fileName, String rawText, boolean hasTables, boolean multiColumnSuspected) {
        String text = rawText == null ? "" : rawText;
        List<String> lines = Arrays.stream(text.split("\\R"))
                .map(String::trim)
                .filter(l -> !l.isEmpty())
                .toList();

        List<EngineDtos.DiagnosticIssue> issues = new ArrayList<>();
        int penalty = 0;

        if (multiColumnSuspected || hasTables) {
            penalty += 22;
            issues.add(EngineDtos.DiagnosticIssue.builder()
                    .code("MULTI_COLUMN_SCRAMBLE")
                    .severity("CRITICAL")
                    .title("Multi-Column / Table Layout Detected")
                    .detail("Legacy ATS parsers (Workday, Taleo, iCIMS) read left-to-right across table cells and scramble multi-column text.")
                    .fixApplied("Converted into a clean single-column linear reading structure.")
                    .build());
        }

        String email = findFirst(EMAIL_PATTERN, text);
        String phone = findFirst(PHONE_PATTERN, text);
        String linkedin = findFirst(LINKEDIN_PATTERN, text);
        String github = findFirst(GITHUB_PATTERN, text);

        if (email.isEmpty() || phone.isEmpty()) {
            penalty += 14;
            issues.add(EngineDtos.DiagnosticIssue.builder()
                    .code("MISSING_CONTACT_FIELDS")
                    .severity("HIGH")
                    .title("Incomplete Parseable Contact Header")
                    .detail("ATS could not extract " + (email.isEmpty() ? "email " : "") + (phone.isEmpty() ? "phone number " : "") + "from standard top lines.")
                    .fixApplied("Normalized contact fields into dedicated single-line header slots.")
                    .build());
        }

        if (linkedin.isEmpty() && github.isEmpty()) {
            penalty += 6;
            issues.add(EngineDtos.DiagnosticIssue.builder()
                    .code("MISSING_SOCIAL_PROOF")
                    .severity("MEDIUM")
                    .title("No LinkedIn or GitHub URL Found")
                    .detail("Technical recruiters and 2027 LLM rankers verify code portfolios and professional profiles.")
                    .fixApplied("Added dedicated LinkedIn, GitHub, and Portfolio profile fields.")
                    .build());
        }

        Map<String, List<String>> sections = splitIntoSections(lines);
        List<String> nonStandardHeaders = detectNonStandardHeaders(lines);
        if (!nonStandardHeaders.isEmpty()) {
            penalty += 12;
            issues.add(EngineDtos.DiagnosticIssue.builder()
                    .code("NON_STANDARD_HEADERS")
                    .severity("HIGH")
                    .title("Non-Standard Section Titles Detected")
                    .detail("Creative headers like '" + String.join("', '", nonStandardHeaders) + "' confuse classic ATS section classifiers.")
                    .fixApplied("Mapped sections to standard ATS headings: Summary, Technical Skills, Experience, Projects, Education.")
                    .build());
        }

        if (!sections.containsKey("SKILLS")) {
            penalty += 10;
            issues.add(EngineDtos.DiagnosticIssue.builder()
                    .code("MISSING_SKILLS_SECTION")
                    .severity("HIGH")
                    .title("Dedicated Technical Skills Section Missing")
                    .detail("ATS keyword matchers look for an explicit Skills section to index core competencies.")
                    .fixApplied("Auto-extracted technical keywords into structured skill categories.")
                    .build());
        }

        List<String> allBullets = extractAllBullets(lines);
        long quantifiedCount = allBullets.stream().filter(b -> METRIC_PATTERN.matcher(b).find()).count();
        if (allBullets.isEmpty() || quantifiedCount < Math.max(2, allBullets.size() / 3)) {
            penalty += 15;
            issues.add(EngineDtos.DiagnosticIssue.builder()
                    .code("UNQUANTIFIED_BULLETS")
                    .severity("HIGH")
                    .title("Low Impact Quantification Density")
                    .detail("Only " + quantifiedCount + " of " + allBullets.size() + " bullets contain measurable metrics (%, ms, x, scale).")
                    .fixApplied("Flagged bullets for metric injection inside Role Strategy & JD Studio.")
                    .build());
        }

        if (issues.isEmpty()) {
            issues.add(EngineDtos.DiagnosticIssue.builder()
                    .code("CLEAN_STRUCTURE")
                    .severity("INFO")
                    .title("Clean Linear Structure Detected")
                    .detail("No severe multi-column scrambling found; ready for JD keyword alignment and 2027 semantic ranking.")
                    .fixApplied("Normalized sections into RankFirst Master Profile schema.")
                    .build());
        }

        int legacyScore = Math.max(28, Math.min(89, 92 - penalty));
        int projectedScore = Math.min(98, Math.max(legacyScore + 18, 91));

        ResumeDtos.MasterProfileDto parsedProfile = buildMasterProfile(lines, sections, email, phone, linkedin, github, text);

        return EngineDtos.RescueAuditResponse.builder()
                .fileName(fileName)
                .rawExtractedText(text)
                .legacyAtsScore(legacyScore)
                .rescuedProjectedScore(projectedScore)
                .parserRiskSummary(legacyScore < 65
                        ? "High ATS Rejection Risk: Legacy formatting or missing signals significantly drop parser accuracy."
                        : "Moderate Optimization Needed: Structure is readable, but keyword & metric density can be elevated to #1 tier.")
                .issues(issues)
                .parsedProfile(parsedProfile)
                .build();
    }

    private ResumeDtos.MasterProfileDto buildMasterProfile(
            List<String> lines,
            Map<String, List<String>> sections,
            String email, String phone, String linkedin, String github,
            String fullText) {

        String name = lines.stream()
                .filter(l -> !l.contains("@") && l.length() >= 3 && l.length() <= 50)
                .filter(l -> !l.toLowerCase(Locale.ROOT).contains("resume") && !l.toLowerCase(Locale.ROOT).contains("curriculum"))
                .findFirst()
                .orElse("Candidate Name");

        String headline = lines.size() > 1 && !lines.get(1).contains("@") && lines.get(1).length() < 90
                ? lines.get(1)
                : "Software Developer";

        String summary = String.join(" ", sections.getOrDefault("SUMMARY", List.of()));
        if (summary.isBlank()) {
            summary = "Results-driven engineer experienced in building scalable full-stack applications and delivering measurable product impact.";
        }

        List<String> detectedSkills = new ArrayList<>();
        String lowerFull = fullText.toLowerCase(Locale.ROOT);
        for (String skill : KNOWN_TECH_SKILLS) {
            if (lowerFull.contains(skill.toLowerCase(Locale.ROOT))) {
                detectedSkills.add(skill);
            }
        }
        for (String sLine : sections.getOrDefault("SKILLS", List.of())) {
            for (String token : sLine.split("[,|•;/]+")) {
                String clean = token.replaceAll("^.*:", "").trim();
                if (clean.length() >= 2 && clean.length() <= 35 && !detectedSkills.contains(clean)) {
                    detectedSkills.add(clean);
                }
            }
        }
        if (detectedSkills.isEmpty()) {
            detectedSkills.addAll(List.of("Java", "Spring Boot", "MySQL", "React", "Git"));
        }

        List<ResumeDtos.SkillGroup> skillGroups = List.of(
                ResumeDtos.SkillGroup.builder()
                        .category("Extracted Technical Skills")
                        .skills(detectedSkills.stream().limit(24).toList())
                        .build()
        );

        List<ResumeDtos.ExperienceItem> experiences = parseExperienceSection(sections.getOrDefault("EXPERIENCE", List.of()));
        List<ResumeDtos.ProjectItem> projects = parseProjectSection(sections.getOrDefault("PROJECTS", List.of()));
        List<ResumeDtos.EducationItem> education = parseEducationSection(sections.getOrDefault("EDUCATION", List.of()));
        List<ResumeDtos.CertificationItem> certs = sections.getOrDefault("CERTIFICATIONS", List.of()).stream()
                .map(c -> ResumeDtos.CertificationItem.builder().name(c.replaceAll("^[•\\-*]+\\s*", "")).issuer("Verified Credential").date("").build())
                .limit(6)
                .toList();

        return ResumeDtos.MasterProfileDto.builder()
                .personalInfo(ResumeDtos.PersonalInfo.builder()
                        .fullName(name)
                        .email(email)
                        .headline(headline)
                        .phone(phone)
                        .location("India / Remote")
                        .linkedinUrl(linkedin)
                        .githubUrl(github)
                        .build())
                .targetRole(headline)
                .experienceLevel(experiences.isEmpty() ? "STUDENT_FRESHER" : "EARLY_CAREER_1_3_YRS")
                .summaryText(summary)
                .technicalSkills(skillGroups)
                .experience(experiences)
                .projects(projects)
                .education(education)
                .certifications(certs)
                .achievements(sections.getOrDefault("ACHIEVEMENTS", List.of()))
                .build();
    }

    private Map<String, List<String>> splitIntoSections(List<String> lines) {
        Map<String, List<String>> map = new LinkedHashMap<>();
        String current = "HEADER";
        for (String line : lines) {
            String classified = classifyHeading(line);
            if (classified != null) {
                current = classified;
                map.putIfAbsent(current, new ArrayList<>());
            } else {
                map.computeIfAbsent(current, k -> new ArrayList<>()).add(line);
            }
        }
        return map;
    }

    private String classifyHeading(String line) {
        if (line.length() > 45) return null;
        String clean = line.toLowerCase(Locale.ROOT).replaceAll("[^a-z\\s]", "").trim();
        if (Set.of("contact", "contact info", "contact information").contains(clean)) return "CONTACT";
        if (Set.of("summary", "professional summary", "profile", "objective", "career objective", "about me", "my journey").contains(clean)) return "SUMMARY";
        if (Set.of("skills", "technical skills", "core competencies", "tech stack", "technologies", "toolbox", "my superpower", "top skills").contains(clean)) return "SKILLS";
        if (Set.of("experience", "work experience", "professional experience", "employment", "internships", "career history").contains(clean)) return "EXPERIENCE";
        if (Set.of("projects", "academic projects", "personal projects", "key projects").contains(clean)) return "PROJECTS";
        if (Set.of("education", "academic background", "qualifications").contains(clean)) return "EDUCATION";
        if (Set.of("certifications", "certificates", "licenses", "licenses certifications").contains(clean)) return "CERTIFICATIONS";
        if (Set.of("achievements", "awards", "honors", "honors awards", "honorsawards").contains(clean)) return "ACHIEVEMENTS";
        if (Set.of("languages", "language proficiency").contains(clean)) return "LANGUAGES";
        return null;
    }

    private List<String> detectNonStandardHeaders(List<String> lines) {
        List<String> nonStandard = List.of("about me", "my journey", "toolbox", "my superpower", "what i do", "life story");
        List<String> found = new ArrayList<>();
        for (String line : lines) {
            String clean = line.toLowerCase(Locale.ROOT).replaceAll("[^a-z\\s]", "").trim();
            if (nonStandard.contains(clean)) {
                found.add(line);
            }
        }
        return found;
    }

    private List<String> extractAllBullets(List<String> lines) {
        return lines.stream()
                .filter(l -> l.startsWith("•") || l.startsWith("-") || l.startsWith("*") || l.length() > 55)
                .toList();
    }

    private static final Pattern DATE_RANGE_PATTERN = Pattern.compile(
            "(?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\\s+)?(?:19|20)\\d{2}(?:\\s*[-–—to]+\\s*(?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\\s+)?(?:(?:19|20)\\d{2}|Present|Current))?",
            Pattern.CASE_INSENSITIVE
    );

    private List<ResumeDtos.ExperienceItem> parseExperienceSection(List<String> lines) {
        if (lines.isEmpty()) return new ArrayList<>();
        List<ResumeDtos.ExperienceItem> items = new ArrayList<>();
        ResumeDtos.ExperienceItem current = null;
        for (String l : lines) {
            boolean isBullet = l.startsWith("•") || l.startsWith("-") || l.startsWith("*");
            if (!isBullet && l.length() < 85) {
                if (current != null) items.add(current);
                String detectedDate = findFirst(DATE_RANGE_PATTERN, l);
                String withoutDate = detectedDate.isEmpty() ? l : l.replace(detectedDate, "").trim();
                String[] parts = withoutDate.split("\\||-|–|@");
                String start = "";
                String end = "";
                if (!detectedDate.isEmpty()) {
                    String[] dr = detectedDate.split("\\s*[-–—]+\\s*|\\s+to\\s+");
                    start = dr[0].trim();
                    end = dr.length > 1 ? dr[1].trim() : "";
                }
                current = ResumeDtos.ExperienceItem.builder()
                        .title(parts[0].trim())
                        .company(parts.length > 1 && !parts[1].isBlank() ? parts[1].trim() : "Organization")
                        .startDate(start)
                        .endDate(end)
                        .bullets(new ArrayList<>())
                        .build();
            } else {
                if (current == null) {
                    current = ResumeDtos.ExperienceItem.builder()
                            .title("Software Engineer")
                            .company("Previous Role")
                            .bullets(new ArrayList<>())
                            .build();
                }
                current.getBullets().add(l.replaceAll("^[•\\-*]+\\s*", "").trim());
            }
        }
        if (current != null) items.add(current);
        return items;
    }

    private List<ResumeDtos.ProjectItem> parseProjectSection(List<String> lines) {
        if (lines.isEmpty()) return new ArrayList<>();
        List<ResumeDtos.ProjectItem> items = new ArrayList<>();
        ResumeDtos.ProjectItem current = null;
        for (String l : lines) {
            boolean isBullet = l.startsWith("•") || l.startsWith("-") || l.startsWith("*");
            if (!isBullet && l.length() < 85) {
                if (current != null) items.add(current);
                String detectedDate = findFirst(DATE_RANGE_PATTERN, l);
                String withoutDate = detectedDate.isEmpty() ? l : l.replace(detectedDate, "").replaceAll("[()]+$", "").trim();
                String[] parts = withoutDate.split("\\||–|—");
                current = ResumeDtos.ProjectItem.builder()
                        .name(parts[0].trim())
                        .roleOrTechStack(parts.length > 1 ? parts[1].trim() : "")
                        .duration(detectedDate)
                        .bullets(new ArrayList<>())
                        .build();
            } else {
                if (current == null) {
                    current = ResumeDtos.ProjectItem.builder()
                            .name("Key Technical Project")
                            .roleOrTechStack("")
                            .duration("")
                            .bullets(new ArrayList<>())
                            .build();
                }
                current.getBullets().add(l.replaceAll("^[•\\-*]+\\s*", "").trim());
            }
        }
        if (current != null) items.add(current);
        return items;
    }

    private List<ResumeDtos.EducationItem> parseEducationSection(List<String> lines) {
        if (lines.isEmpty()) return new ArrayList<>();
        String joined = String.join(" | ", lines.stream().limit(3).toList());
        String detectedDate = findFirst(DATE_RANGE_PATTERN, joined);
        String start = "";
        String end = "";
        if (!detectedDate.isEmpty()) {
            String[] dr = detectedDate.split("\\s*[-–—]+\\s*|\\s+to\\s+");
            if (dr.length > 1) {
                start = dr[0].trim();
                end = dr[1].trim();
            } else {
                end = dr[0].trim();
            }
        }
        return List.of(ResumeDtos.EducationItem.builder()
                .institution(lines.get(0))
                .degree(lines.size() > 1 ? lines.get(1) : "Bachelor of Technology / Science")
                .fieldOfStudy(joined.contains("Computer") ? "Computer Science" : "")
                .startDate(start)
                .endDate(end)
                .build());
    }

    private String findFirst(Pattern p, String text) {
        Matcher m = p.matcher(text);
        return m.find() ? m.group().trim() : "";
    }
}
