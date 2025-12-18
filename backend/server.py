from fastapi import FastAPI, APIRouter, HTTPException, UploadFile, File, BackgroundTasks
from fastapi.responses import FileResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Literal
import uuid
from datetime import datetime, timezone
from emergentintegrations.llm.chat import LlmChat, UserMessage
import shutil
import httpx

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env', override=False)

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Models
class Expense(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    amount: float
    description: str
    category: str = "Other"
    date: str = Field(default_factory=lambda: datetime.now(timezone.utc).date().isoformat())

class Document(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    type: Literal["Boarding Pass", "Hotel Voucher", "Flight Ticket", "Visa/Passport", "Insurance", "Other"]
    file_url: str
    file_name: str
    uploaded_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class TodoItem(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    text: str
    completed: bool = False
    phase: Literal["pre", "during", "after"]
    owner: Optional[str] = None
    completion_date: Optional[str] = None
    expenses: List[Expense] = []

class TripCreate(BaseModel):
    destination: str
    country: str
    start_date: str
    end_date: str
    budget: Optional[float] = None
    notes: Optional[str] = None
    owner: Optional[str] = None
    destination_image_url: Optional[str] = None

class Trip(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    destination: str
    country: str
    start_date: str
    end_date: str
    budget: Optional[float] = None
    notes: Optional[str] = None
    owner: Optional[str] = None
    destination_image_url: Optional[str] = None
    shared_with: List[str] = []
    todos: List[TodoItem] = []
    documents: List[Document] = []
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    status: Literal["upcoming", "ongoing", "completed"] = "upcoming"

class ActionTemplate(BaseModel):
    id: str
    text: str
    phase: Literal["pre", "during", "after"]
    category: str

class VisaRequest(BaseModel):
    country: str

# Predefined action templates
ACTION_TEMPLATES = [
    {"id": "1", "text": "Exchange currency to local money", "phase": "pre", "category": "Financial"},
    {"id": "2", "text": "Get forex card from bank", "phase": "pre", "category": "Financial"},
    {"id": "3", "text": "Purchase international e-SIM card", "phase": "pre", "category": "Connectivity"},
    {"id": "4", "text": "Complete web check-in for flight", "phase": "pre", "category": "Travel"},
    {"id": "5", "text": "Apply for visa and documents", "phase": "pre", "category": "Documentation"},
    {"id": "6", "text": "Get travel insurance policy", "phase": "pre", "category": "Documentation"},
    {"id": "7", "text": "Book accommodation (hotel/Airbnb)", "phase": "pre", "category": "Booking"},
    {"id": "8", "text": "Book flight tickets", "phase": "pre", "category": "Booking"},
    {"id": "9", "text": "Pack luggage and essentials", "phase": "pre", "category": "Packing"},
    {"id": "10", "text": "Photocopy passport and important documents", "phase": "pre", "category": "Documentation"},
    {"id": "11", "text": "Get required vaccinations", "phase": "pre", "category": "Health"},
    {"id": "12", "text": "Inform bank about international travel", "phase": "pre", "category": "Financial"},
    {"id": "13", "text": "Set up international roaming plan", "phase": "pre", "category": "Connectivity"},
    {"id": "14", "text": "Download offline maps for destination", "phase": "pre", "category": "Connectivity"},
    {"id": "15", "text": "Book airport transfer/taxi", "phase": "pre", "category": "Travel"},
    {"id": "16", "text": "Keep all receipts for expenses", "phase": "during", "category": "Financial"},
    {"id": "17", "text": "Track daily expenses in budget", "phase": "during", "category": "Financial"},
    {"id": "18", "text": "Take photos and videos", "phase": "during", "category": "Memories"},
    {"id": "19", "text": "Try local cuisine and specialties", "phase": "during", "category": "Experience"},
    {"id": "20", "text": "Save emergency contact numbers", "phase": "during", "category": "Safety"},
    {"id": "21", "text": "Check-in at hotels/accommodations", "phase": "during", "category": "Accommodation"},
    {"id": "22", "text": "Visit planned tourist attractions", "phase": "during", "category": "Experience"},
    {"id": "23", "text": "Buy souvenirs and gifts", "phase": "during", "category": "Shopping"},
    {"id": "24", "text": "File travel insurance claims if needed", "phase": "after", "category": "Financial"},
    {"id": "25", "text": "Organize and backup photos/videos", "phase": "after", "category": "Memories"},
    {"id": "26", "text": "Share travel experiences with friends", "phase": "after", "category": "Social"},
    {"id": "27", "text": "Unpack and sort belongings", "phase": "after", "category": "Organization"},
    {"id": "28", "text": "Review and categorize expenses", "phase": "after", "category": "Financial"},
    {"id": "29", "text": "Write reviews for hotels and restaurants", "phase": "after", "category": "Social"},
    {"id": "30", "text": "Return borrowed items or equipment", "phase": "after", "category": "Organization"},
]

# Routes
@api_router.get("/")
async def root():
    return {"message": "Travel Manager API"}

@api_router.post("/migrate-expenses")
async def migrate_expenses():
    """Add category field to existing expenses"""
    try:
        trips = await db.trips.find({}, {"_id": 0, "id": 1, "todos": 1}).limit(100).to_list(100)
        updated_count = 0
        
        for trip in trips:
            needs_update = False
            todos = trip.get("todos", [])
            
            for todo in todos:
                if "expenses" in todo and todo["expenses"]:
                    for expense in todo["expenses"]:
                        if "category" not in expense:
                            expense["category"] = "Other"
                            needs_update = True
            
            if needs_update:
                await db.trips.update_one(
                    {"id": trip["id"]},
                    {"$set": {"todos": todos}}
                )
                updated_count += 1
        
        return {"message": f"Migration complete. Updated {updated_count} trips."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/trips/{trip_id}/documents")
async def upload_document(
    trip_id: str,
    file: UploadFile = File(...),
    document_type: str = "Other",
    document_name: str = ""
):
    try:
        # Create uploads directory if it doesn't exist
        upload_dir = Path("/app/backend/uploads")
        upload_dir.mkdir(exist_ok=True)
        
        # Generate unique filename
        file_extension = Path(file.filename).suffix
        unique_filename = f"{uuid.uuid4()}{file_extension}"
        file_path = upload_dir / unique_filename
        
        # Save file
        with file_path.open("wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        
        # Create document record
        document = Document(
            name=document_name or file.filename,
            type=document_type,
            file_url=f"/api/documents/{unique_filename}",
            file_name=unique_filename
        )
        
        # Update trip
        result = await db.trips.find_one_and_update(
            {"id": trip_id},
            {"$push": {"documents": document.model_dump()}},
            return_document=True,
            projection={"_id": 0}
        )
        
        if not result:
            raise HTTPException(status_code=404, detail="Trip not found")
        
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/documents/{filename}")
async def get_document(filename: str):
    file_path = Path(f"/app/backend/uploads/{filename}")
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File not found")
    return FileResponse(file_path)

@api_router.delete("/trips/{trip_id}/documents/{document_id}", response_model=Trip)
async def delete_document(trip_id: str, document_id: str):
    # Get trip to find the document
    trip = await db.trips.find_one({"id": trip_id}, {"_id": 0})
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
    
    # Find and delete the file
    documents = trip.get("documents", [])
    document_to_delete = next((d for d in documents if d["id"] == document_id), None)
    
    if document_to_delete:
        file_path = Path(f"/app/backend/uploads/{document_to_delete['file_name']}")
        if file_path.exists():
            file_path.unlink()
    
    # Remove from database
    result = await db.trips.find_one_and_update(
        {"id": trip_id},
        {"$pull": {"documents": {"id": document_id}}},
        return_document=True,
        projection={"_id": 0}
    )
    
    if not result:
        raise HTTPException(status_code=404, detail="Trip not found")
    
    return result

@api_router.get("/trips", response_model=List[Trip])
async def get_trips(skip: int = 0, limit: int = 100):
    trips = await db.trips.find({}, {"_id": 0}).skip(skip).limit(limit).to_list(limit)
    return trips

async def fetch_destination_image(trip_id: str, destination: str):
    """Fetch destination image from Unsplash API"""
    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(
                "https://api.unsplash.com/search/photos",
                params={
                    "query": f"{destination} landmark cityscape",
                    "per_page": 1,
                    "orientation": "landscape"
                },
                headers={"Authorization": f"Client-ID {os.environ['UNSPLASH_API_KEY']}"}
            )
            
            if response.status_code == 200:
                data = response.json()
                if data.get("results") and len(data["results"]) > 0:
                    image_url = data["results"][0]["urls"]["regular"]
                    await db.trips.update_one(
                        {"id": trip_id},
                        {"$set": {"destination_image_url": image_url}}
                    )
    except Exception as e:
        logging.error(f"Failed to fetch image for {destination}: {str(e)}")

@api_router.post("/trips", response_model=Trip)
async def create_trip(trip_data: TripCreate, background_tasks: BackgroundTasks):
    trip = Trip(**trip_data.model_dump())
    doc = trip.model_dump()
    await db.trips.insert_one(doc)
    
    # Fetch image in background
    background_tasks.add_task(fetch_destination_image, trip.id, trip.destination)
    
    return trip

@api_router.post("/trips/{trip_id}/fetch-image")
async def trigger_image_fetch(trip_id: str, background_tasks: BackgroundTasks):
    trip = await db.trips.find_one({"id": trip_id}, {"_id": 0})
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
    
    background_tasks.add_task(fetch_destination_image, trip_id, trip["destination"])
    return {"message": "Image fetch triggered"}

@api_router.post("/trips/{trip_id}/scan-bill")
async def scan_bill(trip_id: str, file: UploadFile = File(...)):
    try:
        # Save uploaded file temporarily
        upload_dir = Path("/app/backend/uploads/temp")
        upload_dir.mkdir(exist_ok=True, parents=True)
        
        file_extension = Path(file.filename).suffix
        temp_filename = f"{uuid.uuid4()}{file_extension}"
        temp_path = upload_dir / temp_filename
        
        with temp_path.open("wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        
        # Use LLM to extract expense information
        api_key = os.environ.get('EMERGENT_LLM_KEY')
        if not api_key:
            raise HTTPException(status_code=500, detail="API key not configured")
        
        chat = LlmChat(
            api_key=api_key,
            session_id=str(uuid.uuid4()),
            system_message="You are a receipt/bill scanner. Extract expense information and return ONLY valid JSON."
        )
        chat.with_model("anthropic", "claude-4-sonnet-20250514")
        
        # Read file as base64 for vision API
        import base64
        with open(temp_path, "rb") as img_file:
            img_data = base64.b64encode(img_file.read()).decode('utf-8')
        
        prompt = """Analyze this receipt/bill image and extract:
1. Total amount (number only, no currency symbols)
2. Merchant/vendor name or item description
3. Most appropriate category from: Food & Dining, Local Transport, Activities & Tours, Shopping, Accommodation, Flights, Visa & Documents, Insurance, Currency Exchange, Other

Return ONLY a JSON object in this exact format:
{"amount": 1250.50, "description": "Dinner at Thai Restaurant", "category": "Food & Dining"}

If you cannot read the receipt, return: {"amount": null, "description": null, "category": null}"""
        
        user_message = UserMessage(
            text=prompt,
            media=[{"type": "image", "data": img_data, "media_type": f"image/{file_extension[1:]}"} if file_extension in ['.jpg', '.jpeg', '.png'] else None]
        )
        
        response = await chat.send_message(user_message)
        
        # Clean up temp file
        temp_path.unlink()
        
        # Parse JSON response
        import json
        try:
            # Extract JSON from response
            response_text = response.strip()
            if "```json" in response_text:
                response_text = response_text.split("```json")[1].split("```")[0].strip()
            elif "```" in response_text:
                response_text = response_text.split("```")[1].split("```")[0].strip()
            
            expense_data = json.loads(response_text)
            return expense_data
        except json.JSONDecodeError:
            logging.error(f"Failed to parse LLM response: {response}")
            return {"amount": None, "description": None, "category": None}
            
    except Exception as e:
        logging.error(f"Error scanning bill: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to scan bill: {str(e)}")

@api_router.get("/trips/{trip_id}", response_model=Trip)
async def get_trip(trip_id: str):
    trip = await db.trips.find_one({"id": trip_id}, {"_id": 0})
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
    return trip

@api_router.put("/trips/{trip_id}", response_model=Trip)
async def update_trip(trip_id: str, trip_data: TripCreate):
    result = await db.trips.find_one_and_update(
        {"id": trip_id},
        {"$set": trip_data.model_dump()},
        return_document=True,
        projection={"_id": 0}
    )
    if not result:
        raise HTTPException(status_code=404, detail="Trip not found")
    return result

@api_router.delete("/trips/{trip_id}")
async def delete_trip(trip_id: str):
    result = await db.trips.delete_one({"id": trip_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Trip not found")
    return {"message": "Trip deleted successfully"}

@api_router.post("/trips/{trip_id}/todos", response_model=Trip)
async def add_todo(trip_id: str, todo: TodoItem):
    result = await db.trips.find_one_and_update(
        {"id": trip_id},
        {"$push": {"todos": todo.model_dump()}},
        return_document=True,
        projection={"_id": 0}
    )
    if not result:
        raise HTTPException(status_code=404, detail="Trip not found")
    return result

class TodoUpdate(BaseModel):
    completed: Optional[bool] = None
    owner: Optional[str] = None

@api_router.put("/trips/{trip_id}/todos/{todo_id}", response_model=Trip)
async def update_todo(trip_id: str, todo_id: str, update_data: TodoUpdate):
    update_fields = {}
    if update_data.completed is not None:
        update_fields["todos.$.completed"] = update_data.completed
        if update_data.completed:
            update_fields["todos.$.completion_date"] = datetime.now(timezone.utc).isoformat()
        else:
            update_fields["todos.$.completion_date"] = None
    if update_data.owner is not None:
        update_fields["todos.$.owner"] = update_data.owner
    
    if not update_fields:
        raise HTTPException(status_code=400, detail="No fields to update")
    
    result = await db.trips.find_one_and_update(
        {"id": trip_id, "todos.id": todo_id},
        {"$set": update_fields},
        return_document=True,
        projection={"_id": 0}
    )
    if not result:
        raise HTTPException(status_code=404, detail="Trip or todo not found")
    return result

@api_router.delete("/trips/{trip_id}/todos/{todo_id}", response_model=Trip)
async def delete_todo(trip_id: str, todo_id: str):
    result = await db.trips.find_one_and_update(
        {"id": trip_id},
        {"$pull": {"todos": {"id": todo_id}}},
        return_document=True,
        projection={"_id": 0}
    )
    if not result:
        raise HTTPException(status_code=404, detail="Trip not found")
    return result

class ShareRequest(BaseModel):
    email: str

@api_router.post("/trips/{trip_id}/share", response_model=Trip)
async def share_trip(trip_id: str, share_request: ShareRequest):
    trip = await db.trips.find_one({"id": trip_id}, {"_id": 0})
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
    
    shared_with = trip.get("shared_with", [])
    if share_request.email not in shared_with:
        result = await db.trips.find_one_and_update(
            {"id": trip_id},
            {"$addToSet": {"shared_with": share_request.email}},
            return_document=True,
            projection={"_id": 0}
        )
        return result
    return trip

@api_router.delete("/trips/{trip_id}/share/{email}", response_model=Trip)
async def unshare_trip(trip_id: str, email: str):
    result = await db.trips.find_one_and_update(
        {"id": trip_id},
        {"$pull": {"shared_with": email}},
        return_document=True,
        projection={"_id": 0}
    )
    if not result:
        raise HTTPException(status_code=404, detail="Trip not found")
    return result

@api_router.post("/trips/{trip_id}/todos/{todo_id}/expenses", response_model=Trip)
async def add_expense_to_todo(trip_id: str, todo_id: str, expense: Expense):
    result = await db.trips.find_one_and_update(
        {"id": trip_id, "todos.id": todo_id},
        {"$push": {"todos.$.expenses": expense.model_dump()}},
        return_document=True,
        projection={"_id": 0}
    )
    if not result:
        raise HTTPException(status_code=404, detail="Trip or todo not found")
    return result

@api_router.delete("/trips/{trip_id}/todos/{todo_id}/expenses/{expense_id}", response_model=Trip)
async def delete_expense_from_todo(trip_id: str, todo_id: str, expense_id: str):
    trip = await db.trips.find_one({"id": trip_id}, {"_id": 0})
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
    
    for todo in trip.get("todos", []):
        if todo["id"] == todo_id:
            updated_expenses = [e for e in todo.get("expenses", []) if e["id"] != expense_id]
            result = await db.trips.find_one_and_update(
                {"id": trip_id, "todos.id": todo_id},
                {"$set": {"todos.$.expenses": updated_expenses}},
                return_document=True,
                projection={"_id": 0}
            )
            return result
    
    raise HTTPException(status_code=404, detail="Todo not found")

@api_router.get("/action-templates", response_model=List[ActionTemplate])
async def get_action_templates():
    return ACTION_TEMPLATES

@api_router.post("/visa-requirements")
async def get_visa_requirements(request: VisaRequest):
    try:
        api_key = os.environ.get('EMERGENT_LLM_KEY')
        if not api_key:
            raise HTTPException(status_code=500, detail="API key not configured")
        
        chat = LlmChat(
            api_key=api_key,
            session_id=str(uuid.uuid4()),
            system_message="You are a helpful travel assistant specializing in visa requirements for Indian travelers."
        )
        chat.with_model("anthropic", "claude-4-sonnet-20250514")
        
        prompt = f"""Provide CONCISE visa requirements for Indian citizens traveling to {request.country}.

Format your response EXACTLY as follows:

**Visa Type:** [Visa on Arrival / e-Visa / Visa Required / Visa-free]

**Requirements Checklist:**
☐ Valid passport (min 6 months validity)
☐ [Other specific documents needed]
☐ [Specific requirements]

Keep it to max 5-6 checklist items. Be brief and actionable."""
        
        user_message = UserMessage(text=prompt)
        response = await chat.send_message(user_message)
        
        return {"requirements": response, "country": request.country}
    except Exception as e:
        logging.error(f"Error getting visa requirements: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch visa requirements: {str(e)}")

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()