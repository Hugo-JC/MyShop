import { resolveCardImages } from "@lib/util/product-card-helpers"
import SmartImage from "@modules/common/components/smart-image"
import { clx } from "@modules/common/components/ui"
import React from "react"

import PlaceholderImage from "@modules/common/icons/placeholder-image"

type ThumbnailProps = {
  thumbnail?: string | null
  images?: { url: string }[] | null
  size?: "small" | "medium" | "large" | "full" | "square" | "wide" | "portrait"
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
  const { primaryImage, secondaryImage } = resolveCardImages(thumbnail, images)

  return (
    <div
      className={clx(
        "relative overflow-hidden rounded-[var(--ms-radius)] bg-[var(--ms-bg-subtle)] group-hover:bg-[#ECECEE] transition-colors duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
        className,
        {
          "aspect-[16/9] w-full": size === "wide",
          "aspect-[1/1] w-full": size === "square",
          "aspect-[4/5] w-full":
            size === "portrait" || (size !== "square" && size !== "wide"),
          "w-[180px]": size === "small",
          "w-[290px]": size === "medium",
          "w-[440px]": size === "large",
          "w-full": size === "full",
        }
      )}
      data-testid={dataTestid}
    >
      <ImageOrPlaceholder
        primaryImage={primaryImage}
        secondaryImage={secondaryImage}
        size={size}
        isFeatured={isFeatured}
        priority={priority}
      />
    </div>
  )
}

const ImageOrPlaceholder = ({
  primaryImage,
  secondaryImage,
  size,
  isFeatured,
  priority,
}: Pick<ThumbnailProps, "size" | "isFeatured" | "priority"> & {
  primaryImage?: string
  secondaryImage?: string
}) => {
  const paddingClass =
    isFeatured || size === "wide"
      ? "object-contain p-5 sm:p-6"
      : "object-contain p-4 sm:p-5"

  return primaryImage ? (
    <>
      <SmartImage
        src={primaryImage}
        alt="Thumbnail"
        priority={priority}
        loading="eager"
        className={clx(
          "absolute inset-0 transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform",
          paddingClass,
          secondaryImage
            ? "group-hover:opacity-0 group-hover:scale-[1.03]"
            : "group-hover:scale-[1.06]"
        )}
        draggable={false}
        quality={82}
        sizes="(max-width: 576px) 280px, (max-width: 768px) 360px, (max-width: 992px) 480px, 800px"
        fill
      />
      {secondaryImage && (
        <SmartImage
          src={secondaryImage}
          alt="Thumbnail vista alternativa"
          loading="lazy"
          className={clx(
            "absolute inset-0 opacity-0 scale-100 transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform group-hover:opacity-100 group-hover:scale-[1.06]",
            paddingClass
          )}
          draggable={false}
          quality={82}
          sizes="(max-width: 576px) 280px, (max-width: 768px) 360px, (max-width: 992px) 480px, 800px"
          fill
        />
      )}
    </>
  ) : (
    <div className="w-full h-full absolute inset-0 flex items-center justify-center">
      <PlaceholderImage size={size === "small" ? 16 : 24} />
    </div>
  )
}

export default Thumbnail
