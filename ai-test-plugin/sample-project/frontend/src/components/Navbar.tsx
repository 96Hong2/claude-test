import { Link, useNavigate } from 'react-router-dom'
import { ShoppingCart, LogOut } from 'lucide-react'
import { api } from '../lib/api'

export default function Navbar() {
  const navigate = useNavigate()

  async function handleLogout() {
    try {
      await api.logout()
    } catch {
      // ignore
    }
    navigate('/login')
  }

  return (
    <nav className="border-b border-gray-200 bg-white">
      <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
        <Link to="/items" className="text-lg font-bold text-gray-900">
          샘플 스토어
        </Link>
        <div className="flex items-center gap-4">
          <Link
            to="/cart"
            className="flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900 transition-colors"
            aria-label="장바구니"
          >
            <ShoppingCart size={18} />
            <span>장바구니</span>
          </Link>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900 transition-colors"
            aria-label="로그아웃"
          >
            <LogOut size={18} />
            <span>로그아웃</span>
          </button>
        </div>
      </div>
    </nav>
  )
}
