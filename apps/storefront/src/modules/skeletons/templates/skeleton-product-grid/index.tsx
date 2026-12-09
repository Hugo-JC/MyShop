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
        <li key={index}>
          <div className="animate-pulse">
            <div className="aspect-[9/16] w-full bg-gray-100 rounded-rounded" />
            <div className="flex justify-between text-base-regular mt-2">
              <div className="w-2/5 h-6 bg-gray-100" />
              <div className="w-1/5 h-6 bg-gray-100" />
            </div>
          </div>
        </li>
      ))}
    </ul>
  )
}

export default SkeletonProductGrid
