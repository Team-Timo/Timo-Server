package com.Timo.Timo.domain.ai.service;

import java.time.Duration;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import com.Timo.Timo.domain.ai.exception.AiErrorCode;
import com.Timo.Timo.global.exception.CustomException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class GeminiService {

	private static final String GENERATE_CONTENT_PATH = "/v1beta/models/{model}:generateContent";
	private static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(3);
	private static final Duration READ_TIMEOUT = Duration.ofSeconds(10);

	private final ObjectMapper objectMapper;
	private final RestClient restClient = createRestClient();

	@Value("${ai.gemini.base-url:https://generativelanguage.googleapis.com}")
	private String baseUrl;

	@Value("${ai.gemini.api-key:}")
	private String apiKey;

	@Value("${ai.gemini.model}")
	private String model;

	public String generateJson(String prompt) {
		if (apiKey == null || apiKey.isBlank()) {
			throw new CustomException(AiErrorCode.AI_CONFIG_NOT_FOUND);
		}
		if (model == null || model.isBlank()) {
			throw new CustomException(AiErrorCode.AI_CONFIG_NOT_FOUND);
		}

		Map<String, Object> request = Map.of(
			"contents", List.of(Map.of(
				"parts", List.of(Map.of("text", prompt))
			)),
			"generationConfig", Map.of(
				"temperature", 0.2,
				"response_mime_type", "application/json"
			)
		);

		String response = restClient.post()
			.uri(baseUrl + GENERATE_CONTENT_PATH, model)
			.contentType(MediaType.APPLICATION_JSON)
			.header("x-goog-api-key", apiKey)
			.body(request)
			.retrieve()
			.body(String.class);

		return extractText(response);
	}

	private RestClient createRestClient() {
		SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
		requestFactory.setConnectTimeout(CONNECT_TIMEOUT);
		requestFactory.setReadTimeout(READ_TIMEOUT);

		return RestClient.builder()
			.requestFactory(requestFactory)
			.build();
	}

	private String extractText(String response) {
		try {
			JsonNode root = objectMapper.readTree(response);
			JsonNode textNode = root
				.path("candidates")
				.path(0)
				.path("content")
				.path("parts")
				.path(0)
				.path("text");

			if (textNode.isMissingNode() || textNode.asText().isBlank()) {
				throw new CustomException(AiErrorCode.AI_INVALID_RESPONSE);
			}

			return textNode.asText();
		} catch (CustomException exception) {
			throw exception;
		} catch (Exception exception) {
			throw new CustomException(AiErrorCode.AI_RESPONSE_PARSE_FAILED);
		}
	}
}