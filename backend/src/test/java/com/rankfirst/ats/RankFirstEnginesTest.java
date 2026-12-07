package com.rankfirst.ats;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.rankfirst.ats.dto.EngineDtos;
import com.rankfirst.ats.dto.ResumeDtos;
import com.rankfirst.ats.engine.*;
import com.rankfirst.ats.entity.ResumeTemplate;
import com.rankfirst.ats.service.MultiFormatExportService;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class RankFirstEnginesTest {

    @Test
    void rescueAuditAndGapConsentAndMultiFormatExportWorkEndToEnd() throws Exception {
        DocumentTextExtractor extractor = new DocumentTextExtractor();
        ResumeRescueParser rescueParser = new ResumeRescueParser(extractor);

        String messyResume = """
                Rohan Verma
                About Me
                Motivated student seeking a software role.
                Toolbox
                Java, Spring Boot, MySQL, React, Git
                Career History
                Intern @ WebSpark
                - Helped fix backend bugs
                Education
                NIT Bengaluru
                B.Tech Computer Science
                """;

        EngineDtos.RescueAuditResponse audit = rescueParser.auditRawText("legacy.txt", messyResume, false, true);
        assertNotNull(audit);
        assertTrue(audit.getLegacyAtsScore() < audit.getRescuedProjectedScore());
        assertFalse(audit.getIssues().isEmpty());
        assertNotNull(audit.getParsedProfile());
        assertEquals("", audit.getParsedProfile().getExperience().get(0).getStartDate());
        assertEquals("", audit.getParsedProfile().getEducation().get(0).getEndDate());

        var roleRepo = Mockito.mock(com.rankfirst.ats.repository.RoleGuideRepository.class);
        RoleAdvisorEngine advisor = new RoleAdvisorEngine(roleRepo, new ObjectMapper());
        AtsScoringEngine scoringEngine = new AtsScoringEngine();
        JdGapConsentEngine jdEngine = new JdGapConsentEngine(extractor, scoringEngine, advisor);

        EngineDtos.JdAnalyzeRequest analyzeReq = new EngineDtos.JdAnalyzeRequest(
                "Java Full Stack Developer",
                "Razorpay",
                "Required: Java, Spring Boot, MySQL, Docker, CI/CD, Redis, JUnit, Microservices",
                "TEXT",
                "STUDENT_FRESHER",
                audit.getParsedProfile()
        );
        EngineDtos.JdAnalysisResponse analysis = jdEngine.analyze(analyzeReq, audit.getParsedProfile());
        assertFalse(analysis.getMissingPrompts().isEmpty());

        List<EngineDtos.GapConsentDecision> decisions = analysis.getMissingPrompts().stream()
                .map(p -> new EngineDtos.GapConsentDecision(
                        p.getId(), p.getKeyword(), "ADD_RESUME_ONLY",
                        p.getSuggestedBullet(), p.getSuggestedSkillTag(), p.getSuggestedSkillCategory(), p.getTargetSection()))
                .toList();

        EngineDtos.TailorBuildRequest buildReq = new EngineDtos.TailorBuildRequest();
        buildReq.setTargetJobTitle("Java Full Stack Developer");
        buildReq.setTargetCompany("Razorpay");
        buildReq.setJobDescriptionText(analyzeReq.getJobDescriptionText());
        buildReq.setExperienceLevel("STUDENT_FRESHER");
        buildReq.setDecisions(decisions);

        JdGapConsentEngine.TailoredBuildResult built = jdEngine.applyDecisionsAndBuild(buildReq, audit.getParsedProfile());
        assertTrue(built.scoreBreakdown().getOverallScore() >= analysis.getCurrentScore().getOverallScore());

        MultiFormatExportService exporter = new MultiFormatExportService(new ObjectMapper());
        ResumeTemplate tpl = ResumeTemplate.builder()
                .templateCode("TPL-100")
                .name("RankFirst Apex 100")
                .fontFamily("Merriweather")
                .accentColor("#4F46E5")
                .layoutConfigJson("{\"headerAlign\":\"center\",\"dividerStyle\":\"double\",\"density\":\"compact\",\"sectionHeaderCase\":\"upper\"}")
                .build();

        byte[] pdf = exporter.exportPdf(built.tailoredContent(), tpl);
        byte[] docx = exporter.exportDocx(built.tailoredContent(), tpl);
        byte[] txt = exporter.exportPlainText(built.tailoredContent());
        byte[] tex = exporter.exportLatex(built.tailoredContent());
        byte[] json = exporter.exportJsonResume(built.tailoredContent());

        assertTrue(pdf.length > 500 && new String(pdf, 0, 4).equals("%PDF"));
        try (var pdDoc = org.apache.pdfbox.pdmodel.PDDocument.load(new java.io.ByteArrayInputStream(pdf))) {
            String pdfText = new org.apache.pdfbox.text.PDFTextStripper().getText(pdDoc);
            assertTrue(pdfText.contains("TECHNICAL SKILLS"));
            assertTrue(pdfText.contains("Rohan Verma"));
        }
        assertTrue(docx.length > 500);
        try (var xwpf = new org.apache.poi.xwpf.usermodel.XWPFDocument(new java.io.ByteArrayInputStream(docx));
             var ext = new org.apache.poi.xwpf.extractor.XWPFWordExtractor(xwpf)) {
            String docxText = ext.getText();
            assertTrue(docxText.contains("TECHNICAL SKILLS"));
            assertTrue(docxText.contains("Rohan Verma"));
        }
        assertTrue(new String(txt).contains("TECHNICAL SKILLS"));
        assertTrue(new String(tex).contains("\\documentclass"));
        assertTrue(new String(json).contains("jsonresume"));

        BulletImpactEngine bulletEngine = new BulletImpactEngine();
        var rewritten = bulletEngine.rewrite(BulletImpactEngine.BulletRewriteRequest.builder()
                .bullet("Worked on backend bugs in website")
                .targetRole("Java Full Stack Developer")
                .build());
        assertTrue(rewritten.isHasWeakOpener());
        assertFalse(rewritten.isHasQuantification());
        assertEquals(3, rewritten.getVariants().size());
        assertTrue(rewritten.getVariants().get(0).getRewritten().contains("[Insert Metric]"));

        AiCoWriterEngine coWriter = new AiCoWriterEngine(new LlmAssistantClient(new ObjectMapper()));
        var summaryRes = coWriter.generateSummaries(new AiCoWriterEngine.SummaryWizardRequest(
                "Backend Engineer", "Final-Year CSE Student", "Java, Spring Boot, MySQL", "CloudLedger"));
        assertEquals(3, summaryRes.getOptions().size());

        var notesRes = coWriter.expandRoughNotes(new AiCoWriterEngine.ExpandNotesRequest(
                "built a plant store with react and spring boot and razorpay", "Full Stack Developer", null));
        assertFalse(notesRes.getBullets().isEmpty());
        assertTrue(notesRes.getBullets().stream().anyMatch(b -> b.contains("[Insert Metric]")));

        var skillRes = coWriter.suggestSkills(new AiCoWriterEngine.SkillSuggestRequest(
                "Java Backend SDE", "Built microservices with Spring Boot and Docker", List.of("Java", "Spring Boot")));
        assertFalse(skillRes.getCategorizedSuggestions().isEmpty());

        InterviewPrepEngine prepEngine = new InterviewPrepEngine();
        var prepRes = prepEngine.generate(new InterviewPrepEngine.InterviewPrepRequest(
                "Backend Engineer", "Razorpay", null, List.of("Redis", "Kafka"), built.tailoredContent()));
        assertFalse(prepRes.getQuestions().isEmpty());

        AtsParserSimulatorEngine sim = new AtsParserSimulatorEngine();
        var simRes = sim.simulate(built.tailoredContent());
        assertEquals(5, simRes.getVendors().size());
        assertTrue(simRes.getWordCount() > 10);

        OutreachGeneratorEngine outreach = new OutreachGeneratorEngine();
        var outreachRes = outreach.generate(OutreachGeneratorEngine.OutreachRequest.builder()
                .targetJobTitle("Java Full Stack Developer")
                .targetCompany("Razorpay")
                .profile(audit.getParsedProfile())
                .build());
        assertTrue(outreachRes.getCoverLetter().contains("Razorpay"));
        assertTrue(outreachRes.getLinkedInColdDm().length() <= 300);
    }

    @Test
    void dataEncryptionOtpRateLimitAndRealEmailGuardWork() {
        var encryption = new com.rankfirst.ats.security.DataEncryptionService("unit-test-aes-256-secret-seed-2027");
        String sensitive = "+91 98110 24567 | Private PII & Career History";
        String enc1 = encryption.encrypt(sensitive);
        String enc2 = encryption.encrypt(sensitive);

        assertTrue(enc1.startsWith("ENC:v1:"));
        assertNotEquals(enc1, enc2);
        assertFalse(enc1.contains("98110"));
        assertEquals(sensitive, encryption.decrypt(enc1));
        assertEquals(sensitive, encryption.decrypt(enc2));
        assertEquals("legacy-plaintext-row", encryption.decrypt("legacy-plaintext-row"));

        var limiter = new com.rankfirst.ats.security.AuthRateLimitService();
        limiter.checkOtpSendAllowed("candidate@example.com");
        var rateEx = assertThrows(com.rankfirst.ats.exception.ApiException.class,
                () -> limiter.checkOtpSendAllowed("candidate@example.com"));
        assertEquals("OTP_COOLDOWN_ACTIVE", rateEx.getCode());

        var mailDispatch = new com.rankfirst.ats.service.EmailDispatchService(new ObjectMapper());
        assertFalse(mailDispatch.isConfigured());
        var mailEx = assertThrows(com.rankfirst.ats.exception.ApiException.class,
                () -> mailDispatch.sendVerificationOtp("candidate@example.com", "123456", 10));
        assertEquals("EMAIL_SERVICE_NOT_CONFIGURED", mailEx.getCode());
    }

    @Test
    void pastedResumeScoringAccuratelyDifferentiatesStrongWeakAndEmptyResumes() {
        ResumeRescueParser parser = new ResumeRescueParser(new DocumentTextExtractor());

        // 1. Minimal / non-resume text must receive low score and ZERO fabricated Java/Spring Boot skills
        var garbage = parser.auditRawText("pasted.txt", "hello world i want a job please", false, false);
        assertTrue(garbage.getLegacyAtsScore() < 35, "Expected low score for non-resume text, got " + garbage.getLegacyAtsScore());
        assertTrue(garbage.getParsedProfile().getTechnicalSkills().isEmpty(), "Should not hallucinate default skills on blank text");

        // 2. Strong, quantified, complete ATS resume must accurately score >= 82
        String strongResume = """
                Ananya Sharma
                Backend Software Engineer | Java, Spring Boot & Microservices
                ananya.sharma@gmail.com | +91 98110 24567 | Bengaluru, India | linkedin.com/in/ananya-sharma | github.com/ananyasharma

                PROFESSIONAL SUMMARY
                Backend Engineer with 2+ years designing distributed Spring Boot APIs, Redis caches, and high-throughput PostgreSQL services serving 150k+ daily active users.

                TECHNICAL SKILLS
                Languages & Frameworks: Java, Spring Boot, Spring Security, Hibernate, JPA, Python, FastAPI
                Databases & Cloud: PostgreSQL, MySQL, Redis, Docker, Kubernetes, AWS, Kafka, CI/CD, Git

                EXPERIENCE
                Software Engineer — Razorpay (Jun 2024 - Present)
                • Architected payment settlement REST APIs in Spring Boot handling 25,000+ transactions per hour with 99.98% uptime.
                • Optimized PostgreSQL composite indexes and Redis caching, cutting P95 latency by 62% from 480ms to 180ms.
                • Automated CI/CD pipelines with Docker and GitHub Actions, reducing deployment turnaround by 45%.

                PROJECTS
                DistributeQueue — Event Broker | Java, Kafka, Redis (2024)
                • Engineered a dead-letter retry consumer supporting 10k+ events/sec with 0 data loss in integration chaos tests.

                EDUCATION
                NIT Surathkal
                B.Tech Computer Science & Engineering (2020 - 2024) | CGPA: 9.1 / 10.0
                """;
        var strong = parser.auditRawText("strong.txt", strongResume, false, false);
        assertTrue(strong.getLegacyAtsScore() >= 82, "Expected >= 82 for strong quantified resume, got " + strong.getLegacyAtsScore());
        assertTrue(strong.getParsedProfile().getSummaryText().contains("150k+"));
        assertFalse(strong.getParsedProfile().getExperience().isEmpty());
        assertFalse(strong.getParsedProfile().getProjects().isEmpty());
        assertEquals("9.1 / 10.0", strong.getParsedProfile().getEducation().get(0).getGpaOrScore());
        assertTrue(strong.getLegacyAtsScore() > garbage.getLegacyAtsScore() + 45);

        // 3. AI Assistant Chat Engine answers resume audit & bullet rewrite accurately
        LlmAssistantClient llmClient = new LlmAssistantClient(new ObjectMapper());
        AssistantChatEngine assistant = new AssistantChatEngine(
                llmClient,
                new BulletImpactEngine(llmClient),
                new AiCoWriterEngine(llmClient),
                new AtsScoringEngine()
        );
        var auditChat = assistant.chat(new AssistantChatEngine.AssistantRequest(
                "Review my live resume score", "master-profile", strong.getParsedProfile(), List.of()));
        assertNotNull(auditChat.getReply());
        assertTrue(auditChat.getReply().contains("/100"));
        assertFalse(auditChat.getQuickPrompts().isEmpty());

        var rewriteChat = assistant.chat(new AssistantChatEngine.AssistantRequest(
                "Rewrite this bullet: Worked on payment gateway API", "master-profile", strong.getParsedProfile(), List.of()));
        assertTrue(rewriteChat.getReply().contains("[Insert Metric]"));
    }
}
