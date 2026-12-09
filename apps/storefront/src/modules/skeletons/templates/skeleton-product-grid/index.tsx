import repeat from "@lib/util/repeat"

const SkeletonProductGrid = ({
  numberOfProducts = 8,
}: {
  numberOfProducts?: number
}) => {
  return (
    <ul
      className="grid grid-cols-2 small:grid-cols-3 medium:grid-cols-4 gap-x-6 gap-y-8 flex-1"
      data-testid="products-list-loader"
    >
      {repeat(numberOfProducts).map((index) => (
        <li key={index} className="animate-pulse">
          <div className="aspect-[4/3] w-full rounded-[var(--ms-radius)] bg-[var(--ms-bg-subtle)]" />
          <div className="flex justify-between text-base-regular mt-2">
            <div className="w-2/5 h-5 bg-[var(--ms-bg-subtle)] rounded" />
            <div className="w-1/5 h-5 bg-[var(--ms-bg-subtle)] rounded" />
          </div>
        </li>
      ))}
    </ul>
  )
}

export default SkeletonProductGrid
