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
    private static final Pattern LINKEDIN_PATTERN = Pattern.compile("(?:https?://)?(?:www\\.)?linkedin\\.com/in/[a-zA-Z0-9._-]+/?", Pattern.CASE_INSENSITIVE);
    private static final Pattern GITHUB_PATTERN = Pattern.compile("(?:https?://)?(?:www\\.)?github\\.com/[a-zA-Z0-9._-]+/?", Pattern.CASE_INSENSITIVE);
    private static final Pattern PORTFOLIO_PATTERN = Pattern.compile("https?://(?!(?:www\\.)?(?:linkedin\\.com|github\\.com))[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}(?:/[^\\s|]*)?", Pattern.CASE_INSENSITIVE);
    private static final Pattern METRIC_PATTERN = Pattern.compile(
            "(\\d+(?:\\.\\d+)?\\s*%|\\d+(?:\\.\\d+)?x\\b|\\$\\s*\\d+[kmbKMB+]*|₹\\s*\\d+[kmbKlLcCrR+]*|€\\s*\\d+|\\b\\d+\\+?\\s*(?:ms|sec|secs|seconds|mins|minutes|hours|hrs|days|users|customers|clients|requests|reqs|rps|records|transactions|endpoints|apis|microservices|teams|engineers|students|problems|stars|downloads|k\\+|m\\+)\\b|\\b\\d+\\s*/\\s*(?:10|10\\.0|4|4\\.0)\\b)",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern GPA_PATTERN = Pattern.compile(
            "(?:cgpa|gpa|percentage|score)\\s*[:\\-]?\\s*([\\d.]+(?:\\s*/\\s*[\\d.]+|%)?)|\\b([\\d.]+\\s*/\\s*(?:10(?:\\.0)?|4(?:\\.0)?))\\b",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern INLINE_HEADING_PATTERN = Pattern.compile(
            "^(summary|professional summary|profile|objective|career objective|about me|skills|technical skills|core competencies|tech stack|technologies|tools|experience|work experience|professional experience|internships|projects|academic projects|personal projects|education|certifications|achievements|awards|languages)\\s*:\\s*(.+)$",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern DATE_RANGE_PATTERN = Pattern.compile(
            "(?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\\s+)?(?:19|20)\\d{2}(?:\\s*(?:-|–|—|to)\\s*(?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\\s+)?(?:(?:19|20)\\d{2}|Present|Current|Ongoing))?",
            Pattern.CASE_INSENSITIVE
    );

    private static final Set<String> STRONG_ACTION_VERBS = Set.of(
            "architected", "engineered", "built", "designed", "developed", "implemented", "optimized", "reduced",
            "increased", "accelerated", "automated", "spearheaded", "launched", "deployed", "streamlined",
            "orchestrated", "containerized", "migrated", "refactored", "scaled", "delivered", "led", "managed",
            "created", "integrated", "analyzed", "improved", "resolved", "configured", "tested", "mentored",
            "established", "published", "coordinated", "boosted", "cut", "eliminated", "secured"
    );

    private static final List<String> KNOWN_TECH_SKILLS = List.of(
            "Java", "Spring Boot", "Spring Security", "Hibernate", "JPA", "MySQL", "PostgreSQL", "MongoDB", "Redis",
            "React", "TypeScript", "JavaScript", "HTML5", "HTML", "CSS3", "CSS", "Tailwind CSS", "Node.js", "Express", "Next.js",
            "Python", "FastAPI", "Django", "Flask", "Docker", "Kubernetes", "AWS", "Azure", "GCP", "Terraform", "CI/CD",
            "Git", "GitHub", "GitHub Actions", "Jenkins", "REST API", "RESTful APIs", "GraphQL", "Microservices", "Kafka", "RabbitMQ",
            "JUnit", "Mockito", "Maven", "Gradle", "Linux", "SQL", "Power BI", "Tableau", "Excel", "Pandas", "NumPy",
            "Scikit-Learn", "TensorFlow", "PyTorch", "LangChain", "C++", "C#", ".NET", "Go", "Rust", "Flutter", "Kotlin",
            "Data Structures", "Algorithms", "System Design", "OOP", "DBMS", "Operating Systems", "Computer Networks"
    );

    public EngineDtos.RescueAuditResponse parseAndAudit(MultipartFile file) {
        DocumentTextExtractor.ExtractedDocument doc = extractor.extract(file);
        return auditRawText(doc.fileName(), doc.rawText(), doc.hasTablesInDocx(), doc.multiColumnSuspected());
    }

    public EngineDtos.RescueAuditResponse auditRawText(String fileName, String rawText, boolean hasTables, boolean multiColumnSuspected) {
        String text = rawText == null ? "" : rawText.trim();
        List<String> lines = Arrays.stream(text.split("\\R"))
                .map(String::trim)
                .filter(l -> !l.isEmpty())
                .toList();

        int wordCount = text.isBlank() ? 0 : text.split("\\s+").length;

        String email = findFirst(EMAIL_PATTERN, text);
        String phone = findFirst(PHONE_PATTERN, text);
        String linkedin = findFirst(LINKEDIN_PATTERN, text);
        String github = findFirst(GITHUB_PATTERN, text);
        String portfolio = findFirst(PORTFOLIO_PATTERN, text);

        Map<String, List<String>> sections = splitIntoSections(lines);
        List<String> nonStandardHeaders = detectNonStandardHeaders(lines);
        ResumeDtos.MasterProfileDto parsedProfile = buildMasterProfile(lines, sections, email, phone, linkedin, github, portfolio, text);

        List<EngineDtos.DiagnosticIssue> issues = new ArrayList<>();

        // 1. Validity & Content Density Check
        boolean tooShort = wordCount < 35 || lines.size() < 4;
        int sectionSignalCount = 0;
        if (!sections.getOrDefault("SUMMARY", List.of()).isEmpty()) sectionSignalCount++;
        if (!sections.getOrDefault("SKILLS", List.of()).isEmpty()) sectionSignalCount++;
        if (!sections.getOrDefault("EXPERIENCE", List.of()).isEmpty()) sectionSignalCount++;
        if (!sections.getOrDefault("PROJECTS", List.of()).isEmpty()) sectionSignalCount++;
        if (!sections.getOrDefault("EDUCATION", List.of()).isEmpty()) sectionSignalCount++;

        if (tooShort) {
            issues.add(EngineDtos.DiagnosticIssue.builder()
                    .code("INSUFFICIENT_RESUME_CONTENT")
                    .severity("CRITICAL")
                    .title("Insufficient Resume Content (" + wordCount + " words)")
                    .detail("A complete ATS-ready resume typically contains 200–750 words across structured Contact, Skills, Experience/Projects, and Education sections.")
                    .fixApplied("Flagged thin content; expand Master Profile sections before exporting.")
                    .build());
        }

        // 2. Layout & Multi-Column Check (max 15 pts)
        int layoutScore = 15;
        if (multiColumnSuspected || hasTables) {
            layoutScore = 0;
            issues.add(EngineDtos.DiagnosticIssue.builder()
                    .code("MULTI_COLUMN_SCRAMBLE")
                    .severity("CRITICAL")
                    .title("Multi-Column / Table Layout Detected")
                    .detail("Legacy ATS parsers (Workday, Taleo, iCIMS) read left-to-right across table cells and scramble multi-column text.")
                    .fixApplied("Converted into a clean single-column linear reading structure.")
                    .build());
        }

        // 3. Contact Header & Verification Signals (max 20 pts)
        int contactScore = 0;
        if (!parsedProfile.getPersonalInfo().getFullName().isBlank() && !"Candidate Name".equals(parsedProfile.getPersonalInfo().getFullName())) {
            contactScore += 2;
        }
        if (!email.isEmpty()) contactScore += 7;
        if (!phone.isEmpty()) contactScore += 6;
        if (!linkedin.isEmpty() || !github.isEmpty() || !portfolio.isEmpty()) contactScore += 5;

        if (email.isEmpty() || phone.isEmpty()) {
            issues.add(EngineDtos.DiagnosticIssue.builder()
                    .code("MISSING_CONTACT_FIELDS")
                    .severity("HIGH")
                    .title("Incomplete Parseable Contact Header")
                    .detail("ATS could not extract " + (email.isEmpty() ? "email " : "") + (phone.isEmpty() ? "phone number " : "") + "from standard top lines.")
                    .fixApplied("Normalized contact fields into dedicated single-line header slots.")
                    .build());
        }

        if (linkedin.isEmpty() && github.isEmpty() && portfolio.isEmpty()) {
            issues.add(EngineDtos.DiagnosticIssue.builder()
                    .code("MISSING_SOCIAL_PROOF")
                    .severity("MEDIUM")
                    .title("No LinkedIn, GitHub, or Portfolio URL Found")
                    .detail("Technical recruiters and 2027 LLM rankers verify code portfolios and professional profiles.")
                    .fixApplied("Added dedicated LinkedIn, GitHub, and Portfolio profile fields.")
                    .build());
        }

        // 4. Standard ATS Headings & Section Completeness (max 20 pts)
        int structureScore = Math.min(14, sectionSignalCount * 3);
        boolean hasCoreWorkOrProjects = !parsedProfile.getExperience().isEmpty() || !parsedProfile.getProjects().isEmpty();
        if (hasCoreWorkOrProjects) structureScore += 3;
        if (!parsedProfile.getEducation().isEmpty()) structureScore += 3;

        if (!nonStandardHeaders.isEmpty()) {
            structureScore = Math.max(0, structureScore - 8);
            issues.add(EngineDtos.DiagnosticIssue.builder()
                    .code("NON_STANDARD_HEADERS")
                    .severity("HIGH")
                    .title("Non-Standard Section Titles Detected")
                    .detail("Creative headers like '" + String.join("', '", nonStandardHeaders) + "' confuse classic ATS section classifiers.")
                    .fixApplied("Mapped sections to standard ATS headings: Summary, Technical Skills, Experience, Projects, Education.")
                    .build());
        }

        if (sections.getOrDefault("SKILLS", List.of()).isEmpty()) {
            issues.add(EngineDtos.DiagnosticIssue.builder()
                    .code("MISSING_SKILLS_SECTION")
                    .severity(wordCount < 35 ? "HIGH" : "MEDIUM")
                    .title("Dedicated Technical Skills Heading Missing")
                    .detail("ATS keyword matchers prioritize an explicit 'Technical Skills' section heading to index core competencies.")
                    .fixApplied("Structured detected skills cleanly into categorized skill groups.")
                    .build());
        }

        if (!hasCoreWorkOrProjects) {
            issues.add(EngineDtos.DiagnosticIssue.builder()
                    .code("MISSING_EXPERIENCE_OR_PROJECTS")
                    .severity("CRITICAL")
                    .title("No Experience or Projects Section Parsed")
                    .detail("Recruiters and ATS scorecards require concrete Experience or Project entries with action-oriented bullets.")
                    .fixApplied("Highlighted Experience / Projects sections to populate in Master Profile Studio.")
                    .build());
        }

        if (parsedProfile.getEducation().isEmpty()) {
            issues.add(EngineDtos.DiagnosticIssue.builder()
                    .code("MISSING_EDUCATION")
                    .severity("MEDIUM")
                    .title("Education Section Not Detected")
                    .detail("Include an explicit 'Education' heading with institution, degree, field of study, and graduation year.")
                    .fixApplied("Created clean Education section slot.")
                    .build());
        }

        // 5. Bullets, Strong Action Verbs & Impact Quantification (max 25 pts)
        List<String> allBullets = collectParsedOrRawBullets(parsedProfile, lines);
        long quantifiedCount = allBullets.stream().filter(b -> METRIC_PATTERN.matcher(b).find()).count();
        long actionVerbCount = allBullets.stream().filter(this::startsWithStrongActionVerb).count();
        boolean hasDates = !DATE_RANGE_PATTERN.matcher(text).find();

        int impactScore = 0;
        if (!allBullets.isEmpty()) {
            double quantRatio = Math.min(1.0, (double) quantifiedCount / Math.max(2.0, allBullets.size() * 0.55));
            double verbRatio = Math.min(1.0, (double) actionVerbCount / Math.max(2.0, allBullets.size() * 0.65));
            impactScore = (int) Math.round(quantRatio * 14.0 + verbRatio * 11.0);
        }

        if (allBullets.isEmpty() || quantifiedCount < Math.max(2, (int) Math.ceil(allBullets.size() * 0.35))) {
            issues.add(EngineDtos.DiagnosticIssue.builder()
                    .code("UNQUANTIFIED_BULLETS")
                    .severity("HIGH")
                    .title("Low Impact Quantification Density")
                    .detail("Only " + quantifiedCount + " of " + allBullets.size() + " bullets contain measurable metrics (%, ms, x, scale, revenue).")
                    .fixApplied("Flagged bullets for Google XYZ metric injection inside JD & Role Studio.")
                    .build());
        }

        if (!allBullets.isEmpty() && actionVerbCount < Math.max(1, allBullets.size() / 2)) {
            issues.add(EngineDtos.DiagnosticIssue.builder()
                    .code("WEAK_ACTION_VERBS")
                    .severity("MEDIUM")
                    .title("Passive or Weak Bullet Openers")
                    .detail("Only " + actionVerbCount + " of " + allBullets.size() + " bullets start with strong leadership or engineering action verbs.")
                    .fixApplied("Use the XYZ Bullet Rewriter in Master Profile to open bullets with Engineered, Architected, Optimized, or Reduced.")
                    .build());
        }

        if (hasDates && wordCount >= 40) {
            issues.add(EngineDtos.DiagnosticIssue.builder()
                    .code("MISSING_TIMELINE_DATES")
                    .severity("MEDIUM")
                    .title("Missing Employment / Graduation Dates")
                    .detail("No standard month/year timelines detected. ATS chronology calculators require clear date ranges (e.g., May 2025 - Aug 2025).")
                    .fixApplied("Added structured date slots on Experience, Projects, and Education items.")
                    .build());
        }

        // 6. Skill Depth & Resume Length Balance (max 20 pts)
        int detectedSkillCount = parsedProfile.getTechnicalSkills().stream()
                .mapToInt(g -> g.getSkills() == null ? 0 : g.getSkills().size())
                .sum();
        int skillDepthScore = Math.min(12, detectedSkillCount);
        int lengthScore;
        if (wordCount < 45) {
            lengthScore = 1;
        } else if (wordCount < 140) {
            lengthScore = 4;
        } else if (wordCount <= 950) {
            lengthScore = 8;
        } else {
            lengthScore = 5;
            issues.add(EngineDtos.DiagnosticIssue.builder()
                    .code("VERBOSE_LENGTH")
                    .severity("MEDIUM")
                    .title("Resume Exceeds Ideal 1-Page Word Budget (" + wordCount + " words)")
                    .detail("Resumes over 950 words risk spilling across 2+ pages and diluting keyword density.")
                    .fixApplied("Use Auto-Fit 1-Page scaling & concise XYZ rewriting to tighten layout.")
                    .build());
        }

        if (detectedSkillCount < 4) {
            issues.add(EngineDtos.DiagnosticIssue.builder()
                    .code("SPARSE_SKILL_SIGNALS")
                    .severity("HIGH")
                    .title("Low Recognizable Skill Count (" + detectedSkillCount + " detected)")
                    .detail("Fewer than 4 concrete technical or domain skills were extracted. Most ATS filters screen on 8–18 explicit role skills.")
                    .fixApplied("Populate categorized skills inside Technical Skills in Master Profile.")
                    .build());
        }

        int rawComputedScore = layoutScore + contactScore + structureScore + impactScore + skillDepthScore + lengthScore;
        if (tooShort) {
            rawComputedScore = Math.min(rawComputedScore, 34);
        } else if (!hasCoreWorkOrProjects && sections.getOrDefault("SKILLS", List.of()).isEmpty()) {
            rawComputedScore = Math.min(rawComputedScore, 48);
        }

        int accurateScore = Math.max(5, Math.min(98, rawComputedScore));

        // Realistic projected score after RankFirst ATS structural & metric optimization (no inflated floor for empty text)
        int structuralFixGain = 0;
        if (multiColumnSuspected || hasTables) structuralFixGain += 15;
        if (!nonStandardHeaders.isEmpty()) structuralFixGain += 8;
        if (sections.getOrDefault("SKILLS", List.of()).isEmpty() && wordCount >= 35) structuralFixGain += 6;
        if (quantifiedCount < allBullets.size()) structuralFixGain += Math.min(12, Math.max(4, (int) (allBullets.size() - quantifiedCount) * 3));
        if (email.isEmpty() || phone.isEmpty()) structuralFixGain += 8;
        if (tooShort) structuralFixGain = 15;
        int projectedScore = Math.min(98, accurateScore + Math.max(tooShort ? 12 : 4, structuralFixGain));

        if (issues.isEmpty()) {
            issues.add(EngineDtos.DiagnosticIssue.builder()
                    .code("CLEAN_STRUCTURE")
                    .severity("INFO")
                    .title("Strong Single-Column ATS Structure")
                    .detail(wordCount + " words scanned cleanly across " + sectionSignalCount + " standard sections with " + quantifiedCount + " quantified impact bullets.")
                    .fixApplied("Parsed cleanly into structured RankFirst Master Profile.")
                    .build());
        }

        String summaryJudgment = buildJudgmentSummary(accurateScore, wordCount, detectedSkillCount, quantifiedCount, allBullets.size());

        return EngineDtos.RescueAuditResponse.builder()
                .fileName(fileName)
                .rawExtractedText(text)
                .legacyAtsScore(accurateScore)
                .rescuedProjectedScore(projectedScore)
                .parserRiskSummary(summaryJudgment)
                .issues(issues)
                .parsedProfile(parsedProfile)
                .build();
    }

    private String buildJudgmentSummary(int score, int words, int skills, long quantified, int bullets) {
        if (score >= 85) {
            return "Tier-1 ATS Ready (" + score + "/100): Clean single-column structure, " + words + " words, " + skills + " skills, and " + quantified + "/" + bullets + " quantified impact bullets.";
        }
        if (score >= 68) {
            return "Competitive Resume (" + score + "/100): Solid parseability (" + skills + " skills detected), but increasing quantified metrics (" + quantified + "/" + bullets + " bullets) will push this into Top-10% tier.";
        }
        if (score >= 45) {
            return "Moderate ATS Risk (" + score + "/100): Missing signals, weak bullets (" + quantified + "/" + bullets + " quantified), or non-standard headers lower parser rank.";
        }
        return "High ATS Rejection Risk (" + score + "/100): Too sparse (" + words + " words) or missing core Contact, Skills, Experience, or Impact evidence.";
    }

    private ResumeDtos.MasterProfileDto buildMasterProfile(
            List<String> lines,
            Map<String, List<String>> sections,
            String email, String phone, String linkedin, String github, String portfolio,
            String fullText) {

        String name = lines.stream()
                .filter(l -> classifyHeading(l) == null && INLINE_HEADING_PATTERN.matcher(l).matches() == false)
                .map(l -> l.split("\\|")[0].trim())
                .filter(l -> !l.contains("@") && !l.toLowerCase(Locale.ROOT).contains("http") && l.length() >= 3 && l.length() <= 50)
                .filter(l -> !l.toLowerCase(Locale.ROOT).contains("resume") && !l.toLowerCase(Locale.ROOT).contains("curriculum"))
                .findFirst()
                .orElse("Candidate Name");

        String headline = lines.stream()
                .skip(1)
                .filter(l -> classifyHeading(l) == null && !INLINE_HEADING_PATTERN.matcher(l).matches())
                .filter(l -> !l.contains("@") && !l.toLowerCase(Locale.ROOT).contains("linkedin.com") && !l.toLowerCase(Locale.ROOT).contains("github.com"))
                .filter(l -> !PHONE_PATTERN.matcher(l).find() && l.length() >= 4 && l.length() <= 90)
                .findFirst()
                .orElse("");

        String summary = String.join(" ", sections.getOrDefault("SUMMARY", List.of())).trim();

        // Extract skills strictly from text without fabricating fake defaults
        List<String> detectedSkills = new ArrayList<>();
        Set<String> seenLower = new HashSet<>();
        for (String skill : KNOWN_TECH_SKILLS) {
            if (containsWholeSkill(fullText, skill) && seenLower.add(skill.toLowerCase(Locale.ROOT))) {
                detectedSkills.add(skill);
            }
        }
        for (String sLine : sections.getOrDefault("SKILLS", List.of())) {
            String stripped = sLine.replaceFirst("^[A-Za-z0-9 &/+_-]{2,28}:\\s*", "");
            for (String token : stripped.split("[,|•;/]+")) {
                String clean = token.trim();
                if (clean.length() >= 2 && clean.length() <= 36
                        && !clean.toLowerCase(Locale.ROOT).startsWith("http")
                        && seenLower.add(clean.toLowerCase(Locale.ROOT))) {
                    detectedSkills.add(clean);
                }
            }
        }

        List<ResumeDtos.SkillGroup> skillGroups = detectedSkills.isEmpty()
                ? List.of()
                : List.of(ResumeDtos.SkillGroup.builder()
                        .category("Extracted Skills")
                        .skills(detectedSkills.stream().limit(28).toList())
                        .build());

        List<ResumeDtos.ExperienceItem> experiences = parseExperienceSection(sections.getOrDefault("EXPERIENCE", List.of()));
        List<ResumeDtos.ProjectItem> projects = parseProjectSection(sections.getOrDefault("PROJECTS", List.of()));
        List<ResumeDtos.EducationItem> education = parseEducationSection(sections.getOrDefault("EDUCATION", List.of()));
        List<ResumeDtos.CertificationItem> certs = sections.getOrDefault("CERTIFICATIONS", List.of()).stream()
                .map(c -> ResumeDtos.CertificationItem.builder().name(c.replaceAll("^[•\\-*]+\\s*", "")).issuer("").date("").build())
                .limit(8)
                .toList();

        String detectedLocation = detectLocation(lines);

        return ResumeDtos.MasterProfileDto.builder()
                .personalInfo(ResumeDtos.PersonalInfo.builder()
                        .fullName(name)
                        .email(email)
                        .headline(headline)
                        .phone(phone)
                        .location(detectedLocation)
                        .linkedinUrl(linkedin)
                        .githubUrl(github)
                        .portfolioUrl(portfolio)
                        .build())
                .targetRole(headline.isBlank() ? "Software Engineer" : headline)
                .experienceLevel(experiences.isEmpty() ? "STUDENT_FRESHER" : "EARLY_CAREER_1_3_YRS")
                .summaryText(summary)
                .technicalSkills(skillGroups)
                .experience(experiences)
                .projects(projects)
                .education(education)
                .certifications(certs)
                .achievements(sections.getOrDefault("ACHIEVEMENTS", List.of()).stream()
                        .map(a -> a.replaceAll("^[•\\-*]+\\s*", "").trim())
                        .filter(a -> !a.isEmpty())
                        .toList())
                .build();
    }

    private boolean containsWholeSkill(String text, String skill) {
        if (text == null || text.isBlank()) return false;
        String escaped = Pattern.quote(skill);
        Pattern p = Pattern.compile("(?i)(?:^|[^A-Za-z0-9+#.])" + escaped + "(?:$|[^A-Za-z0-9+#.])");
        return p.matcher(text).find();
    }

    private String detectLocation(List<String> lines) {
        Pattern cityRegion = Pattern.compile("\\b([A-Z][a-zA-Z]+(?:\\s+[A-Z][a-zA-Z]+)?,\\s*(?:India|USA|UK|Canada|Germany|Singapore|[A-Z]{2}))\\b");
        for (String line : lines.stream().limit(6).toList()) {
            Matcher m = cityRegion.matcher(line);
            if (m.find()) {
                return m.group(1).trim();
            }
        }
        return "";
    }

    private List<String> collectParsedOrRawBullets(ResumeDtos.MasterProfileDto parsed, List<String> rawLines) {
        List<String> collected = new ArrayList<>();
        if (parsed.getExperience() != null) {
            parsed.getExperience().forEach(e -> {
                if (e.getBullets() != null) collected.addAll(e.getBullets());
            });
        }
        if (parsed.getProjects() != null) {
            parsed.getProjects().forEach(p -> {
                if (p.getBullets() != null) collected.addAll(p.getBullets());
            });
        }
        if (collected.isEmpty()) {
            rawLines.stream()
                    .filter(l -> l.startsWith("•") || l.startsWith("-") || l.startsWith("*"))
                    .map(l -> l.replaceAll("^[•\\-*]+\\s*", "").trim())
                    .forEach(collected::add);
        }
        return collected;
    }

    private boolean startsWithStrongActionVerb(String bullet) {
        if (bullet == null || bullet.isBlank()) return false;
        String firstWord = bullet.trim().replaceAll("^[^A-Za-z]+", "").split("\\s+")[0].toLowerCase(Locale.ROOT);
        return STRONG_ACTION_VERBS.contains(firstWord);
    }

    private Map<String, List<String>> splitIntoSections(List<String> lines) {
        Map<String, List<String>> map = new LinkedHashMap<>();
        String current = "HEADER";
        for (String line : lines) {
            Matcher inlineMatcher = INLINE_HEADING_PATTERN.matcher(line);
            if (inlineMatcher.matches()) {
                String classifiedInline = classifyHeading(inlineMatcher.group(1));
                if (classifiedInline != null) {
                    current = classifiedInline;
                    map.putIfAbsent(current, new ArrayList<>());
                    map.get(current).add(inlineMatcher.group(2).trim());
                    continue;
                }
            }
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
        if (line == null || line.length() > 50) return null;
        String clean = line.toLowerCase(Locale.ROOT).replaceAll("[^a-z\\s]", " ").replaceAll("\\s+", " ").trim();
        if (Set.of("contact", "contact info", "contact information").contains(clean)) return "CONTACT";
        if (Set.of("summary", "professional summary", "profile", "executive summary", "objective", "career objective", "about me", "my journey").contains(clean)) return "SUMMARY";
        if (Set.of("skills", "technical skills", "skills technologies", "core competencies", "tech stack", "technologies", "toolbox", "my superpower", "top skills").contains(clean)) return "SKILLS";
        if (Set.of("experience", "work experience", "professional experience", "employment", "employment history", "internships", "career history", "work history").contains(clean)) return "EXPERIENCE";
        if (Set.of("projects", "academic projects", "personal projects", "key projects", "selected projects").contains(clean)) return "PROJECTS";
        if (Set.of("education", "academic background", "qualifications", "academic qualifications").contains(clean)) return "EDUCATION";
        if (Set.of("certifications", "certificates", "licenses", "licenses certifications").contains(clean)) return "CERTIFICATIONS";
        if (Set.of("achievements", "awards", "honors", "honors awards", "accomplishments", "extracurricular").contains(clean)) return "ACHIEVEMENTS";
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

    private List<ResumeDtos.ExperienceItem> parseExperienceSection(List<String> lines) {
        if (lines.isEmpty()) return new ArrayList<>();
        List<ResumeDtos.ExperienceItem> items = new ArrayList<>();
        ResumeDtos.ExperienceItem current = null;
        for (String l : lines) {
            boolean isBullet = l.startsWith("•") || l.startsWith("-") || l.startsWith("*");
            if (!isBullet && l.length() < 95) {
                if (current != null) items.add(current);
                String detectedDate = findFirst(DATE_RANGE_PATTERN, l);
                String withoutDate = detectedDate.isEmpty() ? l : l.replace(detectedDate, "").replaceAll("[()|]+$", "").trim();
                String[] parts = withoutDate.split("\\s*(?:\\||–|—|@|\\bat\\b)\\s*");
                String start = "";
                String end = "";
                if (!detectedDate.isEmpty()) {
                    String[] dr = detectedDate.split("\\s*[-–—]+\\s*|\\s+to\\s+");
                    start = dr[0].trim();
                    end = dr.length > 1 ? dr[1].trim() : "";
                }
                current = ResumeDtos.ExperienceItem.builder()
                        .title(parts[0].trim())
                        .company(parts.length > 1 && !parts[1].isBlank() ? parts[1].trim() : "")
                        .startDate(start)
                        .endDate(end)
                        .current(end.equalsIgnoreCase("Present") || end.equalsIgnoreCase("Current"))
                        .bullets(new ArrayList<>())
                        .build();
            } else {
                if (current == null) {
                    current = ResumeDtos.ExperienceItem.builder()
                            .title("Experience")
                            .company("")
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
            if (!isBullet && l.length() < 95) {
                if (current != null) items.add(current);
                String detectedDate = findFirst(DATE_RANGE_PATTERN, l);
                String withoutDate = detectedDate.isEmpty() ? l : l.replace(detectedDate, "").replaceAll("[()|]+$", "").trim();
                String[] parts = withoutDate.split("\\s*(?:\\||–|—)\\s*");
                current = ResumeDtos.ProjectItem.builder()
                        .name(parts[0].trim())
                        .roleOrTechStack(parts.length > 1 ? parts[1].trim() : "")
                        .duration(detectedDate)
                        .bullets(new ArrayList<>())
                        .build();
            } else {
                if (current == null) {
                    current = ResumeDtos.ProjectItem.builder()
                            .name("Technical Project")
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
        String joined = String.join(" | ", lines.stream().limit(4).toList());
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
        String gpa = "";
        Matcher gpaMatcher = GPA_PATTERN.matcher(joined);
        if (gpaMatcher.find()) {
            gpa = gpaMatcher.group(1) != null ? gpaMatcher.group(1).trim() : gpaMatcher.group(2).trim();
        }
        return List.of(ResumeDtos.EducationItem.builder()
                .institution(lines.get(0))
                .degree(lines.size() > 1 ? lines.get(1) : "")
                .fieldOfStudy(joined.toLowerCase(Locale.ROOT).contains("computer") ? "Computer Science" : "")
                .startDate(start)
                .endDate(end)
                .gpaOrScore(gpa)
                .build());
    }

    private String findFirst(Pattern p, String text) {
        if (text == null) return "";
        Matcher m = p.matcher(text);
        return m.find() ? m.group().trim() : "";
    }
}
