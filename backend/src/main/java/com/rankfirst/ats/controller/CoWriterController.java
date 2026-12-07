package com.rankfirst.ats.controller;

import com.rankfirst.ats.engine.AiCoWriterEngine;
import com.rankfirst.ats.engine.AssistantChatEngine;
import com.rankfirst.ats.engine.InterviewPrepEngine;
import com.rankfirst.ats.engine.LlmAssistantClient;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/cowriter")
@RequiredArgsConstructor
public class CoWriterController {

    private final AiCoWriterEngine coWriterEngine;
    private final AssistantChatEngine assistantChatEngine;
    private final InterviewPrepEngine interviewPrepEngine;
    private final LlmAssistantClient llmAssistantClient;

    @Data
    public static class TestKeyRequest {
        private String provider; // GEMINI or OPENAI
        private String apiKey;
    }

    @GetMapping("/ai-status")
    public ResponseEntity<Map<String, Object>> aiStatus() {
        String active = llmAssistantClient.getActiveProviderName();
        return ResponseEntity.ok(Map.of(
                "provider", active,
                "liveLlmReady", llmAssistantClient.isConfigured(),
                "modeLabel", "DETERMINISTIC".equals(active)
                        ? "Built-In Free ATS Engine"
                        : ("GEMINI".equals(active) ? "Google Gemini 2.0 Flash" : "OpenAI GPT-4o-mini")
        ));
    }

    @PostMapping("/test-key")
    public ResponseEntity<LlmAssistantClient.KeyTestResult> testKey(@RequestBody TestKeyRequest req) {
        return ResponseEntity.ok(llmAssistantClient.testApiKey(req.getProvider(), req.getApiKey()));
    }

    @PostMapping("/summary")
    public ResponseEntity<AiCoWriterEngine.SummaryWizardResponse> generateSummary(
            @RequestBody AiCoWriterEngine.SummaryWizardRequest request) {
        return ResponseEntity.ok(coWriterEngine.generateSummaries(request));
    }

    @PostMapping("/expand-notes")
    public ResponseEntity<AiCoWriterEngine.ExpandNotesResponse> expandNotes(
            @RequestBody AiCoWriterEngine.ExpandNotesRequest request) {
        return ResponseEntity.ok(coWriterEngine.expandRoughNotes(request));
    }

    @PostMapping("/suggest-skills")
    public ResponseEntity<AiCoWriterEngine.SkillSuggestResponse> suggestSkills(
            @RequestBody AiCoWriterEngine.SkillSuggestRequest request) {
        return ResponseEntity.ok(coWriterEngine.suggestSkills(request));
    }

    @PostMapping("/interview-prep")
    public ResponseEntity<InterviewPrepEngine.InterviewPrepResponse> interviewPrep(
            @RequestBody InterviewPrepEngine.InterviewPrepRequest request) {
        return ResponseEntity.ok(interviewPrepEngine.generate(request));
    }

    @PostMapping("/assistant")
    public ResponseEntity<AssistantChatEngine.AssistantResponse> assistantChat(
            @RequestBody AssistantChatEngine.AssistantRequest request) {
        return ResponseEntity.ok(assistantChatEngine.chat(request));
    }
}
