import unittest
import json
from agents.feasibility_agent import FeasibilityAgent

class TestFeasibilityAgent(unittest.TestCase):
    def setUp(self):
        self.agent = FeasibilityAgent(mode="local")
        self.student_profile = {
            "name": "Jane Doe",
            "degree": "B.Tech Computer Science",
            "semester": "6th Semester",
            "skills": ["Python", "Flask", "SQL", "OpenCV"],
            "interests": ["Computer Vision & Deep Learning"]
        }

    def test_evaluate_idea_success(self):
        idea = "We want to build a real-time smart surveillance system with face detection and vehicle tracking using cameras."
        domain = "Computer Vision & Deep Learning"
        
        result = self.agent.evaluate_idea(idea, domain, self.student_profile)
        
        # Verify schema elements
        self.assertIn("welcome_banner", result)
        self.assertEqual(result["welcome_banner"], "Let's start working on it!")
        self.assertIn("problem_formulation", result)
        self.assertIn("feasibility_score", result)
        self.assertTrue(0 <= result["feasibility_score"] <= 100)
        self.assertIn("matched_skills", result)
        self.assertIn("Python", result["matched_skills"])
        self.assertIn("OpenCV", result["matched_skills"])
        self.assertTrue(len(result["immediate_action_items"]) > 0)
        self.assertTrue(len(result["reasoning_trace"]) > 0)

    def test_terse_idea_penalty(self):
        short_idea = "A basic app."
        result = self.agent.evaluate_idea(short_idea, "General", self.student_profile)
        self.assertLessEqual(result["feasibility_score"], 75)

if __name__ == "__main__":
    unittest.main()
