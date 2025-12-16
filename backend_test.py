import requests
import sys
import json
from datetime import datetime, timedelta

class TravelManagerAPITester:
    def __init__(self, base_url="https://wanderlust-manager.preview.emergentagent.com"):
        self.base_url = base_url
        self.tests_run = 0
        self.tests_passed = 0
        self.test_trip_id = None
        self.test_todo_id = None

    def run_test(self, name, method, endpoint, expected_status, data=None, params=None):
        """Run a single API test"""
        url = f"{self.base_url}/api/{endpoint}"
        headers = {'Content-Type': 'application/json'}

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, params=params)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers, params=params)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    print(f"   Response: {json.dumps(response_data, indent=2)[:200]}...")
                    return True, response_data
                except:
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_data = response.json()
                    print(f"   Error: {error_data}")
                except:
                    print(f"   Error: {response.text}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_root_endpoint(self):
        """Test root API endpoint"""
        return self.run_test("Root API", "GET", "", 200)

    def test_get_trips_empty(self):
        """Test getting trips when empty"""
        return self.run_test("Get Trips (Empty)", "GET", "trips", 200)

    def test_create_trip(self):
        """Test creating a new trip"""
        trip_data = {
            "destination": "Dubai",
            "country": "UAE", 
            "start_date": "2025-03-15",
            "end_date": "2025-03-22",
            "budget": 150000.0,
            "notes": "Business trip with some leisure time"
        }
        success, response = self.run_test("Create Trip", "POST", "trips", 200, data=trip_data)
        if success and 'id' in response:
            self.test_trip_id = response['id']
            print(f"   Created trip with ID: {self.test_trip_id}")
        return success, response

    def test_get_trips_with_data(self):
        """Test getting trips after creating one"""
        return self.run_test("Get Trips (With Data)", "GET", "trips", 200)

    def test_get_trip_by_id(self):
        """Test getting specific trip by ID"""
        if not self.test_trip_id:
            print("❌ Skipped - No trip ID available")
            return False, {}
        return self.run_test("Get Trip by ID", "GET", f"trips/{self.test_trip_id}", 200)

    def test_update_trip(self):
        """Test updating a trip"""
        if not self.test_trip_id:
            print("❌ Skipped - No trip ID available")
            return False, {}
        
        updated_data = {
            "destination": "Dubai Marina",
            "country": "UAE",
            "start_date": "2025-03-15", 
            "end_date": "2025-03-25",
            "budget": 175000.0,
            "notes": "Extended business trip with leisure activities"
        }
        return self.run_test("Update Trip", "PUT", f"trips/{self.test_trip_id}", 200, data=updated_data)

    def test_get_action_templates(self):
        """Test getting action templates"""
        return self.run_test("Get Action Templates", "GET", "action-templates", 200)

    def test_add_todo_to_trip(self):
        """Test adding a todo to trip"""
        if not self.test_trip_id:
            print("❌ Skipped - No trip ID available")
            return False, {}
        
        todo_data = {
            "text": "Exchange currency to AED",
            "phase": "pre",
            "completed": False
        }
        success, response = self.run_test("Add Todo to Trip", "POST", f"trips/{self.test_trip_id}/todos", 200, data=todo_data)
        if success and 'todos' in response and len(response['todos']) > 0:
            self.test_todo_id = response['todos'][-1]['id']
            print(f"   Created todo with ID: {self.test_todo_id}")
        return success, response

    def test_update_todo_status(self):
        """Test updating todo completion status"""
        if not self.test_trip_id or not self.test_todo_id:
            print("❌ Skipped - No trip or todo ID available")
            return False, {}
        
        return self.run_test("Update Todo Status", "PUT", f"trips/{self.test_trip_id}/todos/{self.test_todo_id}", 200, params={"completed": True})

    def test_delete_todo(self):
        """Test deleting a todo"""
        if not self.test_trip_id or not self.test_todo_id:
            print("❌ Skipped - No trip or todo ID available")
            return False, {}
        
        return self.run_test("Delete Todo", "DELETE", f"trips/{self.test_trip_id}/todos/{self.test_todo_id}", 200)

    def test_visa_requirements(self):
        """Test AI visa requirements endpoint"""
        visa_data = {"country": "UAE"}
        return self.run_test("Get Visa Requirements", "POST", "visa-requirements", 200, data=visa_data)

    def test_delete_trip(self):
        """Test deleting a trip"""
        if not self.test_trip_id:
            print("❌ Skipped - No trip ID available")
            return False, {}
        
        return self.run_test("Delete Trip", "DELETE", f"trips/{self.test_trip_id}", 200)

    def test_get_nonexistent_trip(self):
        """Test getting non-existent trip"""
        return self.run_test("Get Non-existent Trip", "GET", "trips/nonexistent-id", 404)

def main():
    print("🚀 Starting Travel Manager API Tests")
    print("=" * 50)
    
    tester = TravelManagerAPITester()
    
    # Test sequence
    test_results = []
    
    # Basic API tests
    test_results.append(tester.test_root_endpoint())
    test_results.append(tester.test_get_trips_empty())
    test_results.append(tester.test_get_action_templates())
    
    # Trip CRUD tests
    test_results.append(tester.test_create_trip())
    test_results.append(tester.test_get_trips_with_data())
    test_results.append(tester.test_get_trip_by_id())
    test_results.append(tester.test_update_trip())
    
    # Todo management tests
    test_results.append(tester.test_add_todo_to_trip())
    test_results.append(tester.test_update_todo_status())
    test_results.append(tester.test_delete_todo())
    
    # AI integration test
    test_results.append(tester.test_visa_requirements())
    
    # Error handling tests
    test_results.append(tester.test_get_nonexistent_trip())
    
    # Cleanup
    test_results.append(tester.test_delete_trip())
    
    # Print results
    print("\n" + "=" * 50)
    print(f"📊 Test Results: {tester.tests_passed}/{tester.tests_run} passed")
    
    failed_tests = [i for i, (success, _) in enumerate(test_results) if not success]
    if failed_tests:
        print(f"❌ Failed test indices: {failed_tests}")
        return 1
    else:
        print("✅ All tests passed!")
        return 0

if __name__ == "__main__":
    sys.exit(main())