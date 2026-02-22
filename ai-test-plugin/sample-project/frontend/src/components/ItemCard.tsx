import { useState } from 'react'
import { ShoppingCart } from 'lucide-react'
import { api } from '../lib/api'

interface Item {
  id: number
  name: string
  price: number
  stock: number
}

interface ItemCardProps {
  item: Item
  onAddSuccess?: (name: string) => void
}

export default function ItemCard({ item, onAddSuccess }: ItemCardProps) {
  const [loading, setLoading] = useState(false)
  const [added, setAdded] = useState(false)

  async function handleAddToCart() {
    setLoading(true)
    try {
      await api.addToCart(item.id, 1)
      setAdded(true)
      onAddSuccess?.(item.name)
      setTimeout(() => setAdded(false), 2000)
    } catch (err) {
      alert(err instanceof Error ? err.message : '추가 실패')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-5 flex flex-col gap-3 shadow-sm hover:shadow-md transition-shadow">
      <div className="h-32 bg-gray-100 rounded-md flex items-center justify-center text-4xl">
        🛍️
      </div>
      <div>
        <h3 className="font-semibold text-gray-900 text-sm">{item.name}</h3>
        <p className="text-xs text-gray-500 mt-0.5">재고 {item.stock}개</p>
      </div>
      <p className="text-lg font-bold text-gray-900">{item.price.toLocaleString()}원</p>
      <button
        onClick={handleAddToCart}
        disabled={loading || item.stock === 0}
        aria-label={`${item.name} 장바구니 담기`}
        className="w-full py-2 px-3 flex items-center justify-center gap-2 text-sm font-medium rounded-md border border-gray-900 text-gray-900 hover:bg-gray-900 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
      >
        <ShoppingCart size={15} />
        {added ? '✓ 추가됨' : loading ? '추가 중...' : '장바구니 담기'}
      </button>
    </div>
  )
}
