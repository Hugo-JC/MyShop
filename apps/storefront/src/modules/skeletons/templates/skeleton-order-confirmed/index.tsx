import repeat from "@lib/util/repeat"

const SkeletonOrderConfirmed = () => {
  return (
    <div className="bg-gray-50 py-6 min-h-[calc(100vh-64px)] animate-pulse">
      <div className="content-container flex justify-center">
        <div className="max-w-4xl h-full bg-white w-full p-10">
          <div className="flex flex-col gap-y-3 pb-10 border-b">
            <div className="w-2/5 h-4 bg-gray-100" />
            <div className="w-3/6 h-6 bg-gray-100" />
            <div className="flex gap-4">
              <div className="w-16 h-4 bg-gray-100" />
              <div className="w-12 h-4 bg-gray-100" />
            </div>
          </div>
          <div className="flex flex-col divide-y divide-dashed border-y my-8">
            {repeat(3).map((i) => (
              <div key={i} className="grid grid-cols-[122px_1fr] gap-x-4 py-4">
                <div className="w-full aspect-[29/34] bg-gray-100" />
                <div className="flex flex-col justify-between">
                  <div className="w-40 h-5 bg-gray-100" />
                  <div className="w-24 h-4 bg-gray-100" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default SkeletonOrderConfirmed
