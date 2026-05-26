export default function Card({ children }: any) {
  return (
    <div className="bg-white p-4 rounded-2xl shadow-md border border-gray-100">
      {children}
    </div>
  )
}