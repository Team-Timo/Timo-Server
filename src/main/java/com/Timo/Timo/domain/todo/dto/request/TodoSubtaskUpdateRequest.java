package com.Timo.Timo.domain.todo.dto.request;

import jakarta.validation.constraints.NotBlank;

public record TodoSubtaskUpdateRequest(
		Long subtaskId,

		@NotBlank
		String content
) { }
