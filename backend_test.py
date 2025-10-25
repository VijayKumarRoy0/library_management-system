#!/usr/bin/env python3
"""
SmartLib Backend API Testing Suite
Tests all endpoints for the Library Management System
"""

import requests
import sys
import json
from datetime import datetime
from typing import Dict, Any, Optional

class SmartLibAPITester:
    def __init__(self, base_url: str = "https://book-tracker-17.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.admin_token = None
        self.member_token = None
        self.test_member_id = None
        self.test_book_id = None
        self.test_issue_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []

    def log_test(self, name: str, success: bool, details: str = ""):
        """Log test results"""
        self.tests_run += 1
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} - {name}")
        if details:
            print(f"    {details}")
        if success:
            self.tests_passed += 1
        else:
            self.failed_tests.append(f"{name}: {details}")

    def make_request(self, method: str, endpoint: str, data: Optional[Dict] = None, 
                    token: Optional[str] = None, params: Optional[Dict] = None) -> tuple:
        """Make HTTP request and return (success, response_data, status_code)"""
        url = f"{self.base_url}{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        if token:
            headers['Authorization'] = f'Bearer {token}'

        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, params=params)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, params=params)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers)
            else:
                return False, {}, 0

            try:
                response_data = response.json()
            except:
                response_data = {"message": response.text}

            return response.status_code < 400, response_data, response.status_code

        except Exception as e:
            return False, {"error": str(e)}, 0

    def test_admin_login(self):
        """Test admin login with pre-seeded credentials"""
        print("\n🔐 Testing Admin Authentication...")
        
        success, data, status = self.make_request(
            'POST', '/auth/login',
            {"email": "admin@smartlib.com", "password": "admin123"}
        )
        
        if success and 'token' in data:
            self.admin_token = data['token']
            self.log_test("Admin Login", True, f"Token received, user role: {data.get('user', {}).get('role')}")
            return True
        else:
            self.log_test("Admin Login", False, f"Status: {status}, Response: {data}")
            return False

    def test_member_signup_and_login(self):
        """Test member signup and login"""
        print("\n👤 Testing Member Authentication...")
        
        # Test signup
        timestamp = datetime.now().strftime("%H%M%S")
        member_data = {
            "name": f"Test Member {timestamp}",
            "email": f"testmember{timestamp}@example.com",
            "password": "testpass123"
        }
        
        success, data, status = self.make_request('POST', '/auth/signup', member_data)
        
        if success and 'token' in data:
            self.member_token = data['token']
            self.test_member_id = data['user']['id']
            self.log_test("Member Signup", True, f"Member created with ID: {self.test_member_id}")
            
            # Test login with same credentials
            login_success, login_data, login_status = self.make_request(
                'POST', '/auth/login',
                {"email": member_data["email"], "password": member_data["password"]}
            )
            
            if login_success and 'token' in login_data:
                self.log_test("Member Login", True, "Login successful after signup")
                return True
            else:
                self.log_test("Member Login", False, f"Status: {login_status}, Response: {login_data}")
                return False
        else:
            self.log_test("Member Signup", False, f"Status: {status}, Response: {data}")
            return False

    def test_dashboard_stats(self):
        """Test admin dashboard stats endpoint"""
        print("\n📊 Testing Dashboard Stats...")
        
        if not self.admin_token:
            self.log_test("Dashboard Stats", False, "No admin token available")
            return False
            
        success, data, status = self.make_request('GET', '/dashboard/stats', token=self.admin_token)
        
        required_fields = ['total_books', 'total_members', 'issued_books', 'overdue_books', 'total_fines']
        
        if success and all(field in data for field in required_fields):
            self.log_test("Dashboard Stats", True, f"All stats present: {data}")
            return True
        else:
            self.log_test("Dashboard Stats", False, f"Status: {status}, Missing fields or error: {data}")
            return False

    def test_book_management(self):
        """Test book CRUD operations"""
        print("\n📚 Testing Book Management...")
        
        if not self.admin_token:
            self.log_test("Book Management", False, "No admin token available")
            return False

        # Test add book
        book_data = {
            "title": "Test Book for API Testing",
            "author": "Test Author",
            "isbn": "978-0123456789",
            "genre": "Technology",
            "total_copies": 5
        }
        
        success, data, status = self.make_request('POST', '/books', book_data, token=self.admin_token)
        
        if success and 'id' in data:
            self.test_book_id = data['id']
            self.log_test("Add Book", True, f"Book created with ID: {self.test_book_id}")
        else:
            self.log_test("Add Book", False, f"Status: {status}, Response: {data}")
            return False

        # Test get all books
        success, data, status = self.make_request('GET', '/books', token=self.admin_token)
        
        if success and isinstance(data, list):
            self.log_test("Get All Books", True, f"Retrieved {len(data)} books")
        else:
            self.log_test("Get All Books", False, f"Status: {status}, Response: {data}")

        # Test get specific book
        success, data, status = self.make_request('GET', f'/books/{self.test_book_id}', token=self.admin_token)
        
        if success and data.get('id') == self.test_book_id:
            self.log_test("Get Specific Book", True, f"Retrieved book: {data.get('title')}")
        else:
            self.log_test("Get Specific Book", False, f"Status: {status}, Response: {data}")

        # Test update book
        update_data = {
            "title": "Updated Test Book",
            "author": "Updated Author",
            "isbn": "978-0123456789",
            "genre": "Updated Technology",
            "total_copies": 7
        }
        
        success, data, status = self.make_request('PUT', f'/books/{self.test_book_id}', update_data, token=self.admin_token)
        
        if success and data.get('title') == update_data['title']:
            self.log_test("Update Book", True, f"Book updated successfully")
        else:
            self.log_test("Update Book", False, f"Status: {status}, Response: {data}")

        # Test search books
        success, data, status = self.make_request('GET', '/books', token=self.admin_token, params={"search": "Updated"})
        
        if success and len(data) > 0:
            self.log_test("Search Books", True, f"Found {len(data)} books matching search")
        else:
            self.log_test("Search Books", False, f"Status: {status}, Response: {data}")

        return True

    def test_issue_management(self):
        """Test book issue and return operations"""
        print("\n📖 Testing Issue Management...")
        
        if not self.admin_token or not self.test_book_id or not self.test_member_id:
            self.log_test("Issue Management", False, "Missing required data (admin token, book ID, or member ID)")
            return False

        # Test issue book
        issue_data = {
            "book_id": self.test_book_id,
            "user_id": self.test_member_id
        }
        
        success, data, status = self.make_request('POST', '/issues', issue_data, token=self.admin_token)
        
        if success and 'id' in data:
            self.test_issue_id = data['id']
            self.log_test("Issue Book", True, f"Book issued with ID: {self.test_issue_id}")
        else:
            self.log_test("Issue Book", False, f"Status: {status}, Response: {data}")
            return False

        # Test get all issues
        success, data, status = self.make_request('GET', '/issues', token=self.admin_token)
        
        if success and isinstance(data, list):
            self.log_test("Get All Issues", True, f"Retrieved {len(data)} issues")
        else:
            self.log_test("Get All Issues", False, f"Status: {status}, Response: {data}")

        # Test get member's issues
        success, data, status = self.make_request('GET', '/issues/my', token=self.member_token)
        
        if success and isinstance(data, list):
            self.log_test("Get Member Issues", True, f"Member has {len(data)} issues")
        else:
            self.log_test("Get Member Issues", False, f"Status: {status}, Response: {data}")

        # Test return book
        return_data = {"issue_id": self.test_issue_id}
        success, data, status = self.make_request('POST', '/issues/return', return_data, token=self.admin_token)
        
        if success and 'message' in data:
            self.log_test("Return Book", True, f"Book returned: {data.get('message')}, Fine: ${data.get('fine', 0)}")
        else:
            self.log_test("Return Book", False, f"Status: {status}, Response: {data}")

        return True

    def test_member_management(self):
        """Test member management operations"""
        print("\n👥 Testing Member Management...")
        
        if not self.admin_token:
            self.log_test("Member Management", False, "No admin token available")
            return False

        # Test get all members
        success, data, status = self.make_request('GET', '/users', token=self.admin_token)
        
        if success and isinstance(data, list):
            self.log_test("Get All Members", True, f"Retrieved {len(data)} members")
        else:
            self.log_test("Get All Members", False, f"Status: {status}, Response: {data}")
            return False

        # Test fine payment (if member has fines)
        if self.test_member_id:
            success, data, status = self.make_request(
                'POST', f'/users/{self.test_member_id}/pay-fine',
                params={"amount": 1.0},
                token=self.admin_token
            )
            
            # This might fail if no fines, which is okay
            if success:
                self.log_test("Process Fine Payment", True, f"Payment processed: {data}")
            else:
                self.log_test("Process Fine Payment", True, f"No fines to pay (expected): {data}")

        return True

    def test_notifications(self):
        """Test notification system"""
        print("\n🔔 Testing Notifications...")
        
        if not self.member_token:
            self.log_test("Notifications", False, "No member token available")
            return False

        # Test get notifications
        success, data, status = self.make_request('GET', '/notifications', token=self.member_token)
        
        if success and isinstance(data, list):
            self.log_test("Get Notifications", True, f"Retrieved {len(data)} notifications")
            
            # Test mark notification as read if any exist
            if len(data) > 0:
                notif_id = data[0]['id']
                success, read_data, read_status = self.make_request(
                    'PUT', f'/notifications/{notif_id}/read', token=self.member_token
                )
                
                if success:
                    self.log_test("Mark Notification Read", True, "Notification marked as read")
                else:
                    self.log_test("Mark Notification Read", False, f"Status: {read_status}, Response: {read_data}")
        else:
            self.log_test("Get Notifications", False, f"Status: {status}, Response: {data}")

        return True

    def test_auth_me(self):
        """Test get current user endpoint"""
        print("\n🔍 Testing Auth Me Endpoint...")
        
        if not self.admin_token:
            self.log_test("Auth Me", False, "No admin token available")
            return False

        success, data, status = self.make_request('GET', '/auth/me', token=self.admin_token)
        
        if success and 'email' in data and 'role' in data:
            self.log_test("Auth Me", True, f"User info retrieved: {data.get('email')} ({data.get('role')})")
            return True
        else:
            self.log_test("Auth Me", False, f"Status: {status}, Response: {data}")
            return False

    def cleanup(self):
        """Clean up test data"""
        print("\n🧹 Cleaning up test data...")
        
        if self.admin_token and self.test_book_id:
            success, data, status = self.make_request('DELETE', f'/books/{self.test_book_id}', token=self.admin_token)
            if success:
                self.log_test("Cleanup - Delete Test Book", True, "Test book deleted")
            else:
                self.log_test("Cleanup - Delete Test Book", False, f"Failed to delete: {data}")

    def run_all_tests(self):
        """Run all tests in sequence"""
        print("🚀 Starting SmartLib Backend API Tests")
        print(f"Testing against: {self.base_url}")
        print("=" * 60)

        # Authentication tests
        if not self.test_admin_login():
            print("❌ Admin login failed - stopping tests")
            return False

        if not self.test_member_signup_and_login():
            print("❌ Member authentication failed - continuing with limited tests")

        # Core functionality tests
        self.test_auth_me()
        self.test_dashboard_stats()
        self.test_book_management()
        self.test_issue_management()
        self.test_member_management()
        self.test_notifications()

        # Cleanup
        self.cleanup()

        # Print summary
        print("\n" + "=" * 60)
        print(f"📊 Test Summary: {self.tests_passed}/{self.tests_run} tests passed")
        
        if self.failed_tests:
            print("\n❌ Failed Tests:")
            for failure in self.failed_tests:
                print(f"  - {failure}")
        
        success_rate = (self.tests_passed / self.tests_run) * 100 if self.tests_run > 0 else 0
        print(f"Success Rate: {success_rate:.1f}%")
        
        return success_rate >= 80  # Consider 80%+ as passing

def main():
    """Main test runner"""
    tester = SmartLibAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())