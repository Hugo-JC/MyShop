import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Text } from "@modules/common/components/ui"

import MyStoreIcon from "../../../common/icons/mystore"
import NextJs from "../../../common/icons/nextjs"

const MyStoreCTA = () => {
  return (
    <Text className="flex gap-x-2 txt-compact-small-plus items-center">
      Powered by
      <LocalizedClientLink href="/mystore" aria-label="MyStore">
        <MyStoreIcon fill="#9ca3af" className="fill-[#9ca3af]" />
      </LocalizedClientLink>
      &
      <a href="https://nextjs.org" target="_blank" rel="noreferrer">
        <NextJs fill="#9ca3af" />
      </a>
    </Text>
  )
}

export default MyStoreCTA
