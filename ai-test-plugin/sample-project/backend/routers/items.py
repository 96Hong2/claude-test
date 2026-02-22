from __future__ import annotations
from typing import List
from fastapi import APIRouter
from models import Item

router = APIRouter()

# 더미 상품 데이터 (인메모리)
ITEMS: List[Item] = [
    Item(id=1, name="무선 키보드", price=89000, stock=15),
    Item(id=2, name="인체공학 마우스", price=65000, stock=8),
    Item(id=3, name="27인치 모니터", price=350000, stock=3),
    Item(id=4, name="USB-C 허브", price=45000, stock=20),
    Item(id=5, name="노트북 스탠드", price=38000, stock=12),
]


@router.get("", response_model=List[Item])
async def get_items():
    """상품 목록 조회 (더미 데이터 5개)"""
    return ITEMS


@router.get("/{item_id}", response_model=Item)
async def get_item(item_id: int):
    item = next((i for i in ITEMS if i.id == item_id), None)
    if not item:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="상품을 찾을 수 없습니다")
    return item
