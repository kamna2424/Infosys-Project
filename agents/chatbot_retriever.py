
import os
import json
import re
import logging
import faiss
import numpy as np

from dotenv import load_dotenv
from langchain_google_genai import GoogleGenerativeAIEmbeddings
from agents.academic_knowledge import AcademicKnowledge
load_dotenv()

logger = logging.getLogger(__name__)


class ChatbotRetriever:

    def __init__(self):
        
        self.academic_knowledge = AcademicKnowledge()
        self.embeddings = GoogleGenerativeAIEmbeddings(
            model="models/gemini-embedding-001",
            google_api_key=os.getenv("GEMINI_API_KEY")
        )

    
    def build_documents(self, project):

        documents = {
            "project_overview": {
                "title": project.get("title"),
                "description": project.get("raw_description"),
                "domain": project.get("domain"),
                "feasibility_score": project.get("feasibility_score")
            },

            "feasibility": project.get("feasibility_report"),
            "technology_stack": project.get("technology_stack_report"),
            "scope": project.get("scope"),
            "timeline": project.get("timeline"),
            "student_skills": project.get("student_skills"),
            "skill_assessment": project.get("skill_assessment")
        }

        agent_outputs = project.get("agent_outputs") or {}

        for agent_name, output in agent_outputs.items():

            if output:
                documents[f"agent: {agent_name}"] = output

        
        project_documents = [
            {
                "source": name,
                "content": json.dumps(
                    content,
                    ensure_ascii=False
                )
            }
            for name, content in documents.items()
            if content
        ]

        academic_documents = self.academic_knowledge.load_documents()

        uploaded_documents = project.get("uploaded_documents") or []

        return project_documents + academic_documents + uploaded_documents


    def tokenize(self, text):

        return set(re.findall(r"\b\w+\b", text.lower()))

    def keyword_retrieve(self, question, documents, top_k):

        question_words = self.tokenize(question)

        scored_documents = []

        for document in documents:

            document_words = self.tokenize(
                document["source"].replace("_", " ")
                + " "
                + document["content"]
            )

            score = len(
                question_words.intersection(document_words)
            )

            scored_documents.append((score, document))

        scored_documents.sort(
            key=lambda item: item[0],
            reverse=True
        )

        return [
            document
            for score, document in scored_documents[:top_k]
            if score > 0
        ]

    def retrieve(self, question, project, top_k=3):

        documents = self.build_documents(project)

        if not documents or top_k <= 0:
            return []

        try:

            texts = [
                doc["source"].replace("_", " ")
                + ": "
                + doc["content"]
                for doc in documents
            ]

            document_vectors = np.array(
                self.embeddings.embed_documents(texts),
                dtype="float32"
            )

            question_vector = np.array(
                [self.embeddings.embed_query(question)],
                dtype="float32"
            )

            faiss.normalize_L2(document_vectors)
            faiss.normalize_L2(question_vector)

            dimension = document_vectors.shape[1]

            index = faiss.IndexFlatIP(dimension)

            index.add(document_vectors)

            scores, indices = index.search(
                question_vector,
                min(top_k, len(documents))
            )

            print("Semantic retrieval successful")

            return [
                documents[i]
                for i in indices[0]
                if i >= 0
            ]

        except Exception as e:

            logger.warning(
                "Semantic retrieval failed: %s",
                type(e).__name__
            )

            print("Using keyword retrieval fallback")

            return self.keyword_retrieve(
                question,
                documents,
                top_k
            )
