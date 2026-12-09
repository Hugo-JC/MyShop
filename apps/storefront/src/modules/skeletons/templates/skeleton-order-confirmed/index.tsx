import repeat from "@lib/util/repeat"

const SkeletonOrderConfirmed = () => {
  return (
    <div className="bg-gray-50 py-6 min-h-[calc(100vh-64px)] animate-pulse">
      <div className="content-container flex justify-center">
        <div className="max-w-4xl h-full bg-white w-full p-10 flex flex-col gap-y-6">
          <div className="w-2/3 h-8 bg-gray-200" />
          <div className="w-1/2 h-5 bg-gray-200" />
          <div className="flex flex-col gap-y-4">
            {repeat(3).map((i) => (
              <div key={i} className="w-full h-20 bg-gray-200" />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default SkeletonOrderConfirmed
