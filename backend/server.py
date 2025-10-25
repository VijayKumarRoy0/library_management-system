from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
from passlib.context import CryptContext
import jwt
from bson import ObjectId

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Security
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
SECRET_KEY = os.environ.get('JWT_SECRET', 'smartlib-secret-key-change-in-production')
ALGORITHM = "HS256"
security = HTTPBearer()

app = FastAPI()
api_router = APIRouter(prefix="/api")

# Models
class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    email: EmailStr
    role: str = "member"  # admin or member
    fines_owed: float = 0.0
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class Book(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    author: str
    isbn: str
    genre: str
    total_copies: int
    available_copies: int
    added_by: str
    added_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class BookCreate(BaseModel):
    title: str
    author: str
    isbn: str
    genre: str
    total_copies: int

class Issue(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    book_id: str
    user_id: str
    issue_date: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    due_date: datetime
    return_date: Optional[datetime] = None
    fine_amount: float = 0.0
    status: str = "issued"  # issued, returned, overdue

class IssueCreate(BaseModel):
    book_id: str
    user_id: str

class ReturnBook(BaseModel):
    issue_id: str

class Notification(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    type: str
    message: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    read: bool = False

class DashboardStats(BaseModel):
    total_books: int
    total_members: int
    issued_books: int
    overdue_books: int
    total_fines: float

# Helper Functions
def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def create_token(data: dict) -> str:
    return jwt.encode(data, SECRET_KEY, algorithm=ALGORITHM)

def decode_token(token: str) -> dict:
    try:
        return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except:
        raise HTTPException(status_code=401, detail="Invalid token")

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    token = credentials.credentials
    payload = decode_token(token)
    user = await db.users.find_one({"email": payload.get("email")}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user

async def get_admin_user(current_user: dict = Depends(get_current_user)):
    if current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return current_user

async def create_notification(user_id: str, type: str, message: str):
    notif = Notification(user_id=user_id, type=type, message=message)
    doc = notif.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.notifications.insert_one(doc)

# Auth Routes
@api_router.post("/auth/signup")
async def signup(user_data: UserCreate):
    existing = await db.users.find_one({"email": user_data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user = User(
        name=user_data.name,
        email=user_data.email,
        role="member"
    )
    doc = user.model_dump()
    doc['password_hash'] = hash_password(user_data.password)
    doc['created_at'] = doc['created_at'].isoformat()
    
    await db.users.insert_one(doc)
    token = create_token({"email": user.email, "role": user.role})
    return {"token": token, "user": user}

@api_router.post("/auth/login")
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email}, {"_id": 0})
    if not user or not verify_password(credentials.password, user['password_hash']):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    token = create_token({"email": user['email'], "role": user['role']})
    user.pop('password_hash', None)
    return {"token": token, "user": user}

@api_router.get("/auth/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    current_user.pop('password_hash', None)
    return current_user

# Book Routes
@api_router.post("/books", response_model=Book)
async def add_book(book_data: BookCreate, current_user: dict = Depends(get_admin_user)):
    book = Book(
        **book_data.model_dump(),
        available_copies=book_data.total_copies,
        added_by=current_user['email']
    )
    doc = book.model_dump()
    doc['added_at'] = doc['added_at'].isoformat()
    await db.books.insert_one(doc)
    return book

@api_router.get("/books", response_model=List[Book])
async def get_books(search: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    query = {}
    if search:
        query = {
            "$or": [
                {"title": {"$regex": search, "$options": "i"}},
                {"author": {"$regex": search, "$options": "i"}},
                {"isbn": {"$regex": search, "$options": "i"}},
                {"genre": {"$regex": search, "$options": "i"}}
            ]
        }
    books = await db.books.find(query, {"_id": 0}).to_list(1000)
    for book in books:
        if isinstance(book['added_at'], str):
            book['added_at'] = datetime.fromisoformat(book['added_at'])
    return books

@api_router.get("/books/{book_id}", response_model=Book)
async def get_book(book_id: str, current_user: dict = Depends(get_current_user)):
    book = await db.books.find_one({"id": book_id}, {"_id": 0})
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")
    if isinstance(book['added_at'], str):
        book['added_at'] = datetime.fromisoformat(book['added_at'])
    return book

@api_router.put("/books/{book_id}", response_model=Book)
async def update_book(book_id: str, book_data: BookCreate, current_user: dict = Depends(get_admin_user)):
    existing = await db.books.find_one({"id": book_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Book not found")
    
    copies_diff = book_data.total_copies - existing['total_copies']
    new_available = existing['available_copies'] + copies_diff
    
    update_data = book_data.model_dump()
    update_data['available_copies'] = new_available
    
    await db.books.update_one({"id": book_id}, {"$set": update_data})
    updated = await db.books.find_one({"id": book_id}, {"_id": 0})
    if isinstance(updated['added_at'], str):
        updated['added_at'] = datetime.fromisoformat(updated['added_at'])
    return updated

@api_router.delete("/books/{book_id}")
async def delete_book(book_id: str, current_user: dict = Depends(get_admin_user)):
    result = await db.books.delete_one({"id": book_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Book not found")
    return {"message": "Book deleted successfully"}

# Issue Routes
@api_router.post("/issues", response_model=Issue)
async def issue_book(issue_data: IssueCreate, current_user: dict = Depends(get_admin_user)):
    book = await db.books.find_one({"id": issue_data.book_id}, {"_id": 0})
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")
    if book['available_copies'] <= 0:
        raise HTTPException(status_code=400, detail="No copies available")
    
    user = await db.users.find_one({"id": issue_data.user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Check if user already has this book issued
    existing_issue = await db.issues.find_one({
        "book_id": issue_data.book_id,
        "user_id": issue_data.user_id,
        "status": "issued"
    })
    if existing_issue:
        raise HTTPException(status_code=400, detail="User already has this book issued")
    
    due_date = datetime.now(timezone.utc) + timedelta(days=14)
    issue = Issue(
        book_id=issue_data.book_id,
        user_id=issue_data.user_id,
        due_date=due_date
    )
    
    doc = issue.model_dump()
    doc['issue_date'] = doc['issue_date'].isoformat()
    doc['due_date'] = doc['due_date'].isoformat()
    
    await db.issues.insert_one(doc)
    await db.books.update_one({"id": issue_data.book_id}, {"$inc": {"available_copies": -1}})
    
    await create_notification(
        issue_data.user_id,
        "issue",
        f"Book '{book['title']}' has been issued to you. Due date: {due_date.strftime('%Y-%m-%d')}"
    )
    
    return issue

@api_router.post("/issues/return")
async def return_book(return_data: ReturnBook, current_user: dict = Depends(get_admin_user)):
    issue = await db.issues.find_one({"id": return_data.issue_id}, {"_id": 0})
    if not issue:
        raise HTTPException(status_code=404, detail="Issue record not found")
    if issue['status'] == "returned":
        raise HTTPException(status_code=400, detail="Book already returned")
    
    return_date = datetime.now(timezone.utc)
    due_date = datetime.fromisoformat(issue['due_date']) if isinstance(issue['due_date'], str) else issue['due_date']
    
    fine = 0.0
    if return_date > due_date:
        days_overdue = (return_date - due_date).days
        fine = days_overdue * 1.0  # $1 per day
    
    await db.issues.update_one(
        {"id": return_data.issue_id},
        {"$set": {
            "return_date": return_date.isoformat(),
            "fine_amount": fine,
            "status": "returned"
        }}
    )
    
    await db.books.update_one({"id": issue['book_id']}, {"$inc": {"available_copies": 1}})
    
    if fine > 0:
        await db.users.update_one({"id": issue['user_id']}, {"$inc": {"fines_owed": fine}})
    
    book = await db.books.find_one({"id": issue['book_id']}, {"_id": 0})
    await create_notification(
        issue['user_id'],
        "return",
        f"Book '{book['title']}' returned successfully. Fine: ${fine:.2f}"
    )
    
    return {"message": "Book returned successfully", "fine": fine}

@api_router.get("/issues")
async def get_issues(user_id: Optional[str] = None, status: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    query = {}
    if user_id:
        query['user_id'] = user_id
    if status:
        query['status'] = status
    
    issues = await db.issues.find(query, {"_id": 0}).to_list(1000)
    
    # Enrich with book and user details
    for issue in issues:
        if isinstance(issue['issue_date'], str):
            issue['issue_date'] = datetime.fromisoformat(issue['issue_date'])
        if isinstance(issue['due_date'], str):
            issue['due_date'] = datetime.fromisoformat(issue['due_date'])
        if issue.get('return_date') and isinstance(issue['return_date'], str):
            issue['return_date'] = datetime.fromisoformat(issue['return_date'])
        
        book = await db.books.find_one({"id": issue['book_id']}, {"_id": 0})
        user = await db.users.find_one({"id": issue['user_id']}, {"_id": 0, "password_hash": 0})
        issue['book'] = book
        issue['user'] = user
    
    return issues

@api_router.get("/issues/my")
async def get_my_issues(current_user: dict = Depends(get_current_user)):
    issues = await db.issues.find({"user_id": current_user['id']}, {"_id": 0}).to_list(1000)
    
    for issue in issues:
        if isinstance(issue['issue_date'], str):
            issue['issue_date'] = datetime.fromisoformat(issue['issue_date'])
        if isinstance(issue['due_date'], str):
            issue['due_date'] = datetime.fromisoformat(issue['due_date'])
        if issue.get('return_date') and isinstance(issue['return_date'], str):
            issue['return_date'] = datetime.fromisoformat(issue['return_date'])
        
        book = await db.books.find_one({"id": issue['book_id']}, {"_id": 0})
        issue['book'] = book
    
    return issues

# User Management
@api_router.get("/users", response_model=List[User])
async def get_users(current_user: dict = Depends(get_admin_user)):
    users = await db.users.find({"role": "member"}, {"_id": 0, "password_hash": 0}).to_list(1000)
    for user in users:
        if isinstance(user.get('created_at'), str):
            user['created_at'] = datetime.fromisoformat(user['created_at'])
    return users

@api_router.post("/users/{user_id}/pay-fine")
async def pay_fine(user_id: str, amount: float, current_user: dict = Depends(get_admin_user)):
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if amount > user['fines_owed']:
        raise HTTPException(status_code=400, detail="Amount exceeds fines owed")
    
    await db.users.update_one({"id": user_id}, {"$inc": {"fines_owed": -amount}})
    await create_notification(user_id, "payment", f"Fine payment of ${amount:.2f} received")
    
    return {"message": "Fine payment processed", "remaining": user['fines_owed'] - amount}

# Notifications
@api_router.get("/notifications")
async def get_notifications(current_user: dict = Depends(get_current_user)):
    notifs = await db.notifications.find({"user_id": current_user['id']}, {"_id": 0}).sort("created_at", -1).to_list(100)
    for notif in notifs:
        if isinstance(notif.get('created_at'), str):
            notif['created_at'] = datetime.fromisoformat(notif['created_at'])
    return notifs

@api_router.put("/notifications/{notif_id}/read")
async def mark_notification_read(notif_id: str, current_user: dict = Depends(get_current_user)):
    await db.notifications.update_one({"id": notif_id, "user_id": current_user['id']}, {"$set": {"read": True}})
    return {"message": "Notification marked as read"}

# Dashboard Stats
@api_router.get("/dashboard/stats", response_model=DashboardStats)
async def get_dashboard_stats(current_user: dict = Depends(get_admin_user)):
    total_books = await db.books.count_documents({})
    total_members = await db.users.count_documents({"role": "member"})
    issued_books = await db.issues.count_documents({"status": "issued"})
    
    # Check overdue
    now = datetime.now(timezone.utc)
    all_issued = await db.issues.find({"status": "issued"}, {"_id": 0}).to_list(1000)
    overdue = 0
    for issue in all_issued:
        due_date = datetime.fromisoformat(issue['due_date']) if isinstance(issue['due_date'], str) else issue['due_date']
        if now > due_date:
            overdue += 1
    
    # Total fines
    users = await db.users.find({}, {"_id": 0, "fines_owed": 1}).to_list(1000)
    total_fines = sum(u.get('fines_owed', 0) for u in users)
    
    return DashboardStats(
        total_books=total_books,
        total_members=total_members,
        issued_books=issued_books,
        overdue_books=overdue,
        total_fines=total_fines
    )

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def startup_db():
    # Create admin user if not exists
    admin = await db.users.find_one({"email": "admin@smartlib.com"})
    if not admin:
        admin_user = User(
            name="Admin",
            email="admin@smartlib.com",
            role="admin"
        )
        doc = admin_user.model_dump()
        doc['password_hash'] = hash_password("admin123")
        doc['created_at'] = doc['created_at'].isoformat()
        await db.users.insert_one(doc)
        logger.info("Admin user created: admin@smartlib.com / admin123")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
