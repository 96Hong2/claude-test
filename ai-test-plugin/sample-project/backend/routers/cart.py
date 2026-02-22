from __future__ import annotations
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from models import CartItem, CartItemResponse, MessageResponse
from routers.auth import get_current_user
from routers.items import ITEMS

router = APIRouter()

# 인메모리 장바구니 저장소 {email: [{item_id, quantity}]}
carts = {}


def get_user_cart(email: str):
    if email not in carts:
        carts[email] = []
    return carts[email]


@router.get("", response_model=List[CartItemResponse])
async def get_cart(current_user: str = Depends(get_current_user)):
    """장바구니 조회"""
    user_cart = get_user_cart(current_user)
    result = []
    for cart_item in user_cart:
        item = next((i for i in ITEMS if i.id == cart_item["item_id"]), None)
        if item:
            result.append(CartItemResponse(
                item_id=item.id,
                name=item.name,
                price=item.price,
                quantity=cart_item["quantity"],
            ))
    return result


@router.post("", response_model=MessageResponse)
async def add_to_cart(
    cart_item: CartItem,
    current_user: str = Depends(get_current_user),
):
    """장바구니에 상품 추가"""
    item = next((i for i in ITEMS if i.id == cart_item.item_id), None)
    if not item:
        raise HTTPException(status_code=404, detail="상품을 찾을 수 없습니다")
    if cart_item.quantity < 1:
        raise HTTPException(status_code=400, detail="수량은 1 이상이어야 합니다")
    if cart_item.quantity > item.stock:
        raise HTTPException(status_code=400, detail=f"재고가 부족합니다 (재고: {item.stock})")

    user_cart = get_user_cart(current_user)
    existing = next((c for c in user_cart if c["item_id"] == cart_item.item_id), None)
    if existing:
        existing["quantity"] += cart_item.quantity
    else:
        user_cart.append({"item_id": cart_item.item_id, "quantity": cart_item.quantity})

    return MessageResponse(message=f"'{item.name}'이(가) 장바구니에 추가되었습니다")


@router.delete("/{item_id}", response_model=MessageResponse)
async def remove_from_cart(
    item_id: int,
    current_user: str = Depends(get_current_user),
):
    """장바구니에서 상품 삭제"""
    user_cart = get_user_cart(current_user)
    original_len = len(user_cart)
    carts[current_user] = [c for c in user_cart if c["item_id"] != item_id]
    if len(carts[current_user]) == original_len:
        raise HTTPException(status_code=404, detail="장바구니에 해당 상품이 없습니다")
    return MessageResponse(message="상품이 장바구니에서 삭제되었습니다")
