import unittest
import json
from app import app
from database import init_db, SessionLocal
from models import User, ProjectIdea

class TestMentorAPI(unittest.TestCase):
    def setUp(self):
        app.config["TESTING"] = True
        self.client = app.test_client()
        with app.app_context():
            init_db()

    def test_get_config(self):
        res = self.client.get("/api/config")
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertIn("domains", data)
        self.assertIn("common_skills", data)

    def test_auth_and_profile_flow(self):
        # 1. Register new student
        register_payload = {
            "name": "Maya Patel",
            "email": "maya.patel@university.edu",
            "password": "SecurePassword123",
            "role": "student"
        }
        res = self.client.post("/api/auth/register", json=register_payload)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data["success"])
        self.assertEqual(data["user"]["name"], "Maya Patel")
        self.assertEqual(data["user"]["role"], "student")
        self.assertFalse(data["user"]["profile_completed"])

        # 2. Complete Profile
        profile_data = {
            "name": "Maya Patel",
            "degree": "B.Tech Computer Science & AI",
            "department": "Computer Science & Engineering",
            "semester": "7th Semester",
            "institution": "Apex Institute of Technology",
            "roll_number": "CS2023-104",
            "skills": ["Python", "PyTorch", "Flask", "OpenCV"],
            "interests": ["Computer Vision & Deep Learning"],
            "achievements": "Published undergraduate workshop paper; Dean's Honor Roll."
        }
        res = self.client.post("/api/user/profile", json=profile_data)
        self.assertEqual(res.status_code, 200)
        p_data = res.get_json()
        self.assertTrue(p_data["success"])
        self.assertTrue(p_data["user"]["profile_completed"])
        self.assertEqual(p_data["user"]["degree"], "B.Tech Computer Science & AI")

        # 3. Submit 2-3 line project idea
        idea_payload = {
            "title": "Smart Attendance & Emotion Tracking in Classrooms",
            "domain": "Computer Vision & Deep Learning",
            "idea_text": "We want to develop an edge-computing attendance system that uses smart cameras to detect registered faces and assess lecture engagement. The system records presence into the academic database automatically."
        }
        res = self.client.post("/api/project/submit", json=idea_payload)
        self.assertEqual(res.status_code, 200)
        i_data = res.get_json()
        self.assertTrue(i_data["success"])
        self.assertEqual(i_data["welcome_banner"], "Let's start working on it!")
        self.assertIn("evaluation", i_data)
        self.assertIn("feasibility_score", i_data["evaluation"])
        self.assertTrue(i_data["evaluation"]["feasibility_score"] >= 75)

        # 4. Check user ideas
        res = self.client.get("/api/project/my-ideas")
        self.assertEqual(res.status_code, 200)
        ideas_data = res.get_json()
        self.assertTrue(ideas_data["success"])
        self.assertEqual(len(ideas_data["ideas"]), 1)

        # 5. Logout
        res = self.client.post("/api/auth/logout")
        self.assertEqual(res.status_code, 200)

        # Check logged out state
        res = self.client.get("/api/auth/current-user")
        self.assertIsNone(res.get_json()["user"])

    def test_faculty_flow(self):
        # Register faculty
        faculty_payload = {
            "name": "Dr. Sarah Jenkins",
            "email": "s.jenkins@university.edu",
            "password": "FacultyPass123",
            "role": "faculty"
        }
        res = self.client.post("/api/auth/register", json=faculty_payload)
        self.assertEqual(res.status_code, 200)
        
        # Check faculty overview
        res = self.client.get("/api/faculty/overview")
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data["success"])
        self.assertIn("metrics", data)

if __name__ == "__main__":
    unittest.main()
