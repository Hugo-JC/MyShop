import SmartImage from "@modules/common/components/smart-image"
import { clx } from "@modules/common/components/ui"
import React from "react"

import PlaceholderImage from "@modules/common/icons/placeholder-image"

type ThumbnailProps = {
  thumbnail?: string | null
  images?: { url: string }[] | null
  size?: "small" | "medium" | "large" | "full" | "square" | "wide"
  isFeatured?: boolean
  priority?: boolean
  className?: string
  "data-testid"?: string
}

const Thumbnail: React.FC<ThumbnailProps> = ({
  thumbnail,
  images,
  size = "small",
  isFeatured,
  priority = false,
  className,
  "data-testid": dataTestid,
}) => {
  const initialImage = thumbnail || images?.[0]?.url

  return (
    <div
      className={clx(
        "relative w-full overflow-hidden rounded-[calc(var(--ms-radius)-2px)] transition-colors duration-200",
        isFeatured
          ? "bg-[var(--ms-bg-surface)]"
          : "bg-[var(--ms-bg-subtle)]",
        className,
        {
          "aspect-[4/3]": isFeatured && size !== "wide",
          "aspect-[16/9]": size === "wide",
          "aspect-[4/5]": !isFeatured && size !== "square" && size !== "wide",
          "aspect-[1/1]": size === "square",
          "w-[180px]": size === "small",
          "w-[290px]": size === "medium",
          "w-[440px]": size === "large",
          "w-full": size === "full" || size === "wide",
        }
      )}
      data-testid={dataTestid}
    >
      <ImageOrPlaceholder
        image={initialImage}
        size={size}
        isFeatured={isFeatured}
        priority={priority}
      />
    </div>
  )
}

const ImageOrPlaceholder = ({
  image,
  size,
  isFeatured,
  priority,
}: Pick<ThumbnailProps, "size" | "isFeatured" | "priority"> & {
  image?: string
}) => {
  return image ? (
    <SmartImage
      src={image}
      alt="Thumbnail"
      priority={priority}
      loading="eager"
      className={clx(
        "absolute inset-0 transition-transform duration-300 group-hover:scale-[1.03]",
        isFeatured || size === "wide"
          ? "object-contain p-3"
          : "object-contain p-2"
      )}
      draggable={false}
      quality={82}
      sizes="(max-width: 576px) 280px, (max-width: 768px) 360px, (max-width: 992px) 480px, 800px"
      fill
    />
  ) : (
    <div className="w-full h-full absolute inset-0 flex items-center justify-center">
      <PlaceholderImage size={size === "small" ? 16 : 24} />
    </div>
  )
}

export default Thumbnail
