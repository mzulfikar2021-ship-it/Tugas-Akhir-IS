from fastapi import FastAPI, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
from datetime import datetime, timedelta, timezone
from jose import JWTError, jwt
from passlib.context import CryptContext

# FASTAPI INIT
app = FastAPI(
    title="FastAPI CRUD + JWT - Tema Stock Barang",
    version="1.0.0"
)

# KONFIGURASI CORS UNTUK NEXT.JS (PORT 3000)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# JWT CONFIGURATION
SECRET_KEY = "rahasia_stock_barang_kelompok_is_2026"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60

# PASSWORD HASH & HTTP BEARER
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()


# MODEL DATA STOCK BARANG
class StockBarang(BaseModel):
    kode_barang: str
    nama_barang: str
    kategori: str
    stok: int
    satuan: str = "Unit"
    harga: float
    deskripsi: Optional[str] = "-"


# MODEL LOGIN
class LoginRequest(BaseModel):
    username: str
    password: str


# SIMULASI DATABASE USER
users_db = {
    "admin": {
        "username": "admin",
        # Password default: kamilganteng
        "hashed_password": "$2b$12$Fi.hVq9734ppo42GNGHOYOb/In6/0joClSUfST11H8aocusyersE2",
        "role": "admin",
    }
}

# SIMULASI DATABASE STOCK BARANG (DATA AWAL)
items_db: dict[int, dict] = {
    1: {
        "kode_barang": "BRG-001",
        "nama_barang": "Laptop ASUS Vivobook 15",
        "kategori": "Elektronik",
        "stok": 12,
        "satuan": "Unit",
        "harga": 9500000,
        "deskripsi": "Stok gudang utama lantai 1",
    },
    2: {
        "kode_barang": "BRG-002",
        "nama_barang": "Mouse Wireless Logitech M331",
        "kategori": "Aksesoris",
        "stok": 35,
        "satuan": "Pcs",
        "harga": 245000,
        "deskripsi": "Warna hitam silent click",
    },
}


# VERIFY PASSWORD
def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return pwd_context.verify(plain_password, hashed_password)
    except Exception:
        return False


# CREATE JWT TOKEN
def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (
        expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


# GET CURRENT USER (VALIDASI JWT)
def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security)
):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Token tidak valid atau telah kedaluwarsa.",
        headers={"WWW-Authenticate": "Bearer"},
    )
    token = credentials.credentials
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username = payload.get("sub")
        role = payload.get("role")
        if not username or not role:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    user = users_db.get(username)
    if user is None:
        raise credentials_exception
    return user


# ROOT ENDPOINT
@app.get("/")
async def root():
    return {
        "message": "FastAPI Stock Barang API is running",
        "authentication": "JWT",
    }


# LOGIN ENDPOINT
@app.post("/login")
async def login(request: LoginRequest):
    user = users_db.get(request.username)
    if user is None or not verify_password(request.password, user["hashed_password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Username atau password salah",
        )

    access_token = create_access_token({
        "sub": user["username"],
        "role": user["role"],
    })
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "username": user["username"],
    }


# CEK USER LOGIN
@app.get("/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    return {
        "username": current_user["username"],
        "role": current_user["role"],
    }


# READ ALL - GET SEMUA STOCK BARANG (UNTUK TABEL DASHBOARD)
@app.get("/items")
async def read_all_items(current_user: dict = Depends(get_current_user)):
    result = [
        {"id": item_id, **data}
        for item_id, data in sorted(items_db.items())
    ]
    return {
        "total": len(result),
        "items": result,
    }


# READ BY ID - GET 1 STOCK BARANG
@app.get("/items/{item_id}")
async def read_item(
    item_id: int,
    current_user: dict = Depends(get_current_user)
):
    if item_id not in items_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Barang dengan ID {item_id} tidak ditemukan",
        )
    return {
        "item_id": item_id,
        "item": items_db[item_id],
    }


# CREATE - POST TAMBAH STOCK BARANG BARU
@app.post("/items/{item_id}", status_code=status.HTTP_201_CREATED)
async def create_item(
    item_id: int,
    item: StockBarang,
    current_user: dict = Depends(get_current_user)
):
    if item_id in items_db:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Barang dengan ID {item_id} sudah terdaftar. Gunakan tombol Perbarui (PUT).",
        )
    items_db[item_id] = item.model_dump()
    return {
        "message": f"Data barang berhasil ditambahkan oleh {current_user['username']}",
        "item_id": item_id,
        "item": items_db[item_id],
    }


# UPDATE - PUT PERBARUI STOCK BARANG
@app.put("/items/{item_id}")
async def update_item(
    item_id: int,
    item: StockBarang,
    current_user: dict = Depends(get_current_user)
):
    if item_id not in items_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Barang dengan ID {item_id} tidak ditemukan",
        )
    items_db[item_id] = item.model_dump()
    return {
        "message": f"Data barang berhasil diperbarui oleh {current_user['username']}",
        "item_id": item_id,
        "item": items_db[item_id],
    }


# DELETE - HAPUS STOCK BARANG
@app.delete("/items/{item_id}")
async def delete_item(
    item_id: int,
    current_user: dict = Depends(get_current_user)
):
    if item_id not in items_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Barang dengan ID {item_id} tidak ditemukan",
        )
    deleted_item = items_db.pop(item_id)
    return {
        "message": f"Data barang berhasil dihapus oleh {current_user['username']}",
        "deleted_item": deleted_item,
    }