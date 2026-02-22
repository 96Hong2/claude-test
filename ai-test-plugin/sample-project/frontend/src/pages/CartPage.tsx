import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Trash2 } from 'lucide-react'
import Navbar from '../components/Navbar'
import { api } from '../lib/api'

interface CartItem {
  item_id: number
  name: string
  price: number
  quantity: number
}

export default function CartPage() {
  const [cart, setCart] = useState<CartItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  async function loadCart() {
    try {
      const data = await api.getCart()
      setCart(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : '장바구니 로드 실패')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadCart()
  }, [])

  async function handleRemove(item_id: number, name: string) {
    if (!confirm(`'${name}'을(를) 장바구니에서 삭제하시겠습니까?`)) return
    try {
      await api.removeFromCart(item_id)
      setCart((prev) => prev.filter((i) => i.item_id !== item_id))
    } catch (err) {
      alert(err instanceof Error ? err.message : '삭제 실패')
    }
  }

  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0)

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="max-w-2xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">장바구니</h1>

        {loading && (
          <div className="text-center py-16 text-gray-400">불러오는 중...</div>
        )}

        {error && (
          <div className="text-center py-16 text-red-500">{error}</div>
        )}

        {!loading && !error && cart.length === 0 && (
          <div className="text-center py-16">
            <p className="text-gray-400 mb-4">장바구니가 비어 있습니다</p>
            <button
              onClick={() => navigate('/items')}
              className="text-sm text-gray-900 underline"
            >
              쇼핑 계속하기
            </button>
          </div>
        )}

        {!loading && !error && cart.length > 0 && (
          <>
            <div className="space-y-3">
              {cart.map((item) => (
                <div
                  key={item.item_id}
                  className="bg-white border border-gray-200 rounded-lg px-5 py-4 flex items-center justify-between shadow-sm"
                >
                  <div>
                    <p className="font-medium text-gray-900 text-sm">{item.name}</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {item.price.toLocaleString()}원 × {item.quantity}개
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <p className="font-bold text-gray-900 text-sm">
                      {(item.price * item.quantity).toLocaleString()}원
                    </p>
                    <button
                      onClick={() => handleRemove(item.item_id, item.name)}
                      aria-label={`${item.name} 삭제`}
                      className="text-gray-400 hover:text-red-500 transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 bg-white border border-gray-200 rounded-lg px-5 py-4">
              <div className="flex justify-between items-center">
                <span className="font-semibold text-gray-900">총합</span>
                <span className="text-xl font-bold text-gray-900">
                  {total.toLocaleString()}원
                </span>
              </div>
            </div>

            <button
              onClick={() => navigate('/items')}
              className="mt-4 w-full py-2.5 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-100 transition-colors"
            >
              쇼핑 계속하기
            </button>
          </>
        )}
      </main>
    </div>
  )
}
