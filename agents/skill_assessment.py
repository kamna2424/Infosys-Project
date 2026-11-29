"""Gemini-powered question generation and grading for skill assessments."""

import os
from typing import List, Literal

from dotenv import load_dotenv
from google import genai
from pydantic import BaseModel, ConfigDict, Field

load_dotenv()

QUESTIONS_PER_TOPIC = 3
MAX_ASSESSMENT_TOPICS = 8


class GeneratedQuestion(BaseModel):
    model_config = ConfigDict(extra="forbid")

    topic: str = Field(min_length=1, max_length=80)
    question: str = Field(min_length=8, max_length=500)
    options: List[str] = Field(min_length=4, max_length=4)
    correct_index: int = Field(ge=0, le=3)
    explanation: str = Field(min_length=4, max_length=400)
    difficulty: Literal["beginner", "intermediate", "advanced"]


class GeneratedAssessment(BaseModel):
    model_config = ConfigDict(extra="forbid")

    questions: List[GeneratedQuestion]


class SkillAssessmentAgent:
    """Generate a short quiz for chosen skills and score it deterministically."""

    def __init__(self):
        self.api_key = os.getenv("GEMINI_API_KEY")
        self.model = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")

    def generate_quiz(self, topics: List[str]) -> dict:
        topics = self._validate_topics(topics)
        if not self.api_key:
            raise ValueError(
                "Gemini API key is missing. Add GEMINI_API_KEY to your .env file."
            )

        prompt = f"""
Create a fair introductory technical skills assessment for a student.
Generate exactly {QUESTIONS_PER_TOPIC} multiple-choice questions for each
selected topic, and no questions for other topics.

Selected topics (use these exact topic names in the topic field): {topics}

Requirements:
- Include a balanced mix of beginner, intermediate, and advanced questions
  for each selected topic.
- Questions must have exactly four distinct answer options and exactly one
  correct answer.
- Make questions technically accurate, unambiguous, and suitable for a
  university student. Avoid trick questions and version-specific details.
- For programming languages, ask about syntax, data types, control flow, or
  common standard-library behavior. For AI and machine-learning topics, ask
  about core concepts and practical choices.
- The correct_index is zero-based and must point to the correct option.
- Explanations should briefly explain why the correct option is right.
- Return only data matching the supplied JSON schema. Do not include a score.
"""

        client = genai.Client(api_key=self.api_key)
        response = client.interactions.create(
            model=self.model,
            input=prompt,
            generation_config={"thinking_level": "low"},
            response_format={
                "type": "text",
                "mime_type": "application/json",
                "schema": GeneratedAssessment.model_json_schema(),
            },
        )

        output_text = getattr(response, "output_text", None)
        if not output_text:
            raise ValueError("Gemini returned an empty assessment. Please try again.")

        generated = GeneratedAssessment.model_validate_json(output_text)
        expected = {topic.casefold(): topic for topic in topics}
        per_topic = {topic: 0 for topic in topics}
        normalized_questions = []

        for question in generated.questions:
            canonical_topic = expected.get(question.topic.strip().casefold())
            if not canonical_topic:
                raise ValueError(
                    "Gemini returned a question for a topic you did not select. "
                    "Please generate the assessment again."
                )
            if len({option.strip().casefold() for option in question.options}) != 4:
                raise ValueError(
                    "Gemini returned duplicate answer choices. Please try again."
                )

            per_topic[canonical_topic] += 1
            normalized_questions.append({
                "id": f"question_{len(normalized_questions) + 1}",
                "topic": canonical_topic,
                "question": question.question.strip(),
                "options": [option.strip() for option in question.options],
                "correct_index": question.correct_index,
                "explanation": question.explanation.strip(),
                "difficulty": question.difficulty,
            })

        if any(count != QUESTIONS_PER_TOPIC for count in per_topic.values()):
            raise ValueError(
                "Gemini did not return the expected number of questions for each "
                "topic. Please try again."
            )

        return {
            "model": self.model,
            "topics": topics,
            "questions": normalized_questions,
        }

    @staticmethod
    def _validate_topics(topics: List[str]) -> List[str]:
        if not isinstance(topics, list):
            raise ValueError("Choose one or more technical skills to assess.")

        normalized = []
        seen = set()
        for topic in topics:
            if not isinstance(topic, str):
                continue
            cleaned = topic.strip()
            if cleaned and cleaned.casefold() not in seen:
                normalized.append(cleaned)
                seen.add(cleaned.casefold())

        if not normalized:
            raise ValueError("Choose at least one technical skill to assess.")
        if len(normalized) > MAX_ASSESSMENT_TOPICS:
            raise ValueError(
                f"Choose no more than {MAX_ASSESSMENT_TOPICS} skills per assessment."
            )
        return normalized

    @staticmethod
    def public_quiz(quiz: dict) -> dict:
        """Remove answer keys and explanations before sending the quiz to a student."""
        return {
            "topics": quiz.get("topics", []),
            "questions": [
                {
                    "id": question["id"],
                    "topic": question["topic"],
                    "question": question["question"],
                    "options": question["options"],
                    "difficulty": question["difficulty"],
                }
                for question in quiz.get("questions", [])
            ],
        }

    @staticmethod
    def grade_quiz(quiz: dict, answers) -> dict:
        if not isinstance(answers, dict):
            raise ValueError("Submit your answers before finishing the assessment.")

        questions = quiz.get("questions", [])
        expected_ids = {question.get("id") for question in questions}
        if not questions or set(answers) != expected_ids:
            raise ValueError("Please answer every question before submitting.")

        topic_scores = {
            topic: {"correct": 0, "total": 0}
            for topic in quiz.get("topics", [])
        }
        review = []

        for question in questions:
            selected = answers.get(question["id"])
            if type(selected) is not int or not 0 <= selected < len(question["options"]):
                raise ValueError("One or more selected answers are invalid.")

            is_correct = selected == question["correct_index"]
            score = topic_scores[question["topic"]]
            score["total"] += 1
            if is_correct:
                score["correct"] += 1

            review.append({
                "question": question["question"],
                "topic": question["topic"],
                "selected_index": selected,
                "correct_index": question["correct_index"],
                "correct_option": question["options"][question["correct_index"]],
                "correct": is_correct,
                "explanation": question["explanation"],
            })

        areas = []
        for topic, score in topic_scores.items():
            percent = round(score["correct"] / score["total"] * 100)
            if score["correct"] == 0:
                level = "Needs practice"
            elif score["correct"] == 1:
                level = "Developing"
            elif score["correct"] < score["total"]:
                level = "Good foundation"
            else:
                level = "Strong foundation"

            areas.append({
                "topic": topic,
                "correct": score["correct"],
                "total": score["total"],
                "score_percent": percent,
                "level": level,
            })

        total_correct = sum(area["correct"] for area in areas)
        total_questions = sum(area["total"] for area in areas)
        return {
            "topics": quiz.get("topics", []),
            "areas": areas,
            "correct_answers": total_correct,
            "total_questions": total_questions,
            "score_percent": round(total_correct / total_questions * 100),
            "review": review,
        }
