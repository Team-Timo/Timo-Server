package com.Timo.Timo.domain.todo.entity;

import com.Timo.Timo.global.common.BaseTimeEntity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.Length;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

@Entity
@Table(name = "subtasks")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Subtask extends BaseTimeEntity {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "id")
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "todo_id", nullable = false)
  @OnDelete(action = OnDeleteAction.CASCADE)
  private Todo todo;

	@Column(name = "content", nullable = false, length = Length.LONG32)
	private String content;

	@Column(name = "sort_order", nullable = false)
	private Integer sortOrder;

	public static Subtask of(String content, int sortOrder) {
		Subtask subtask = new Subtask();
		subtask.content = content;
		subtask.sortOrder = sortOrder;
		return subtask;
	}

	public void updateContent(String content) {
		this.content = content;
	}

	void assignTodo(Todo todo) {
		this.todo = todo;
	}
}
