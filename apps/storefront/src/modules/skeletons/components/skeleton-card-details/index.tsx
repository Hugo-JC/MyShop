const SkeletonCardDetails = () => {
  return (
    <div className="flex flex-col gap-1 my-4 transition-all duration-150 ease-in-out">
      <div className="h-4 bg-gray-200 rounded-md w-2/5 animate-pulse mb-1" />
      <div className="h-10 bg-gray-200 rounded-md w-full animate-pulse" />
    </div>
  )
}

export default SkeletonCardDetails
