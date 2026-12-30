/**
 * MyShop admin icon set.
 *
 * Hugeicons (https://hugeicons.com, stroke-rounded free set) is the base icon
 * library. Each export keeps the Lucide component name the admin already used
 * so call sites stay readable; icons with no Hugeicons equivalent fall back to
 * Lucide. Import icons from here, never from "lucide-react" directly.
 */
import { forwardRef, type SVGProps } from "react"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"
import {
  Add01Icon,
  Alert02Icon,
  AlertCircleIcon,
  Analytics01Icon,
  ArchiveIcon,
  ArrowDown01Icon,
  ArrowDown02Icon,
  ArrowLeft01Icon,
  ArrowLeft02Icon,
  ArrowRight01Icon,
  ArrowRight02Icon,
  ArrowUp01Icon,
  ArrowUp02Icon,
  ArrowUpDownIcon,
  ArrowUpRight01Icon,
  BankIcon,
  Briefcase01Icon,
  CheckmarkBadge01Icon,
  FootballIcon,
  LaptopIcon,
  PerfumeIcon,
  Restaurant01Icon,
  Sofa01Icon,
  TShirtIcon,
  CableIcon,
  Calendar03Icon,
  Cancel01Icon,
  ChartDecreaseIcon,
  ChartIncreaseIcon,
  CheckmarkCircle02Icon,
  CircleIcon,
  Clock01Icon,
  CloudUploadIcon,
  Coins01Icon,
  ComputerIcon,
  Copy01Icon,
  CreditCardIcon,
  CrownIcon,
  Cursor01Icon,
  Delete02Icon,
  DeliveryTruck01Icon,
  DiscountTag01Icon,
  Download04Icon,
  DragDropVerticalIcon,
  File01Icon,
  FilterHorizontalIcon,
  FlashIcon,
  FloppyDiskIcon,
  Folder01Icon,
  GiftIcon,
  Globe02Icon,
  GridViewIcon,
  Heading02Icon,
  Home01Icon,
  Image01Icon,
  ImageAdd01Icon,
  InformationCircleIcon,
  Invoice01Icon,
  Layers01Icon,
  LeftToRightListBulletIcon,
  LeftToRightListNumberIcon,
  Link01Icon,
  LinkSquare02Icon,
  Loading03Icon,
  Location01Icon,
  Logout01Icon,
  Mail01Icon,
  Megaphone01Icon,
  MessageMultiple01Icon,
  MinusSignIcon,
  Moon02Icon,
  MoreHorizontalIcon,
  Notification03Icon,
  PackageAddIcon,
  PackageIcon,
  PackageOpenIcon,
  PaintBoardIcon,
  PaintBrush01Icon,
  PencilEdit01Icon,
  PencilEdit02Icon,
  Plug02Icon,
  Redo02Icon,
  RefreshIcon,
  Rocket01Icon,
  RotateLeft01Icon,
  Search01Icon,
  SecurityCheckIcon,
  SentIcon,
  Settings02Icon,
  Share08Icon,
  ShoppingBag01Icon,
  ShoppingCart01Icon,
  SidebarLeft01Icon,
  SidebarLeftIcon,
  SmartPhone01Icon,
  SparklesIcon,
  SquareLock02Icon,
  StarIcon,
  Store01Icon,
  Sun03Icon,
  Tablet01Icon,
  Tag01Icon,
  TextBoldIcon,
  TextItalicIcon,
  Tick02Icon,
  Undo02Icon,
  UnplugIcon,
  Upload04Icon,
  UserMultiple02Icon,
  ViewIcon,
  ViewOffIcon,
  Wallet01Icon,
  AddCircleIcon,
  HelpCircleIcon,
  SourceCodeIcon,
  BookOpen01Icon,
  KeyboardIcon,
  NewReleasesIcon,
  LayoutTopIcon,
  LayoutBottomIcon,
  TextIcon,
  UnfoldMoreIcon,
  Logout03Icon,
  TextFontIcon,
  Layout01Icon,
  UserCircleIcon,
  FavouriteIcon,
  UserIcon,
  Menu01Icon,
  TextAlignLeftIcon,
  TextAlignCenterIcon,
  TextAlignRightIcon,
  TextAllCapsIcon,
  MagnetIcon,
  DiamondIcon,
  ImageNotFound01Icon,
  ColorPickerIcon,
  CursorPointer01Icon,
} from "@hugeicons/core-free-icons"

export type IconProps = Omit<SVGProps<SVGSVGElement>, "ref"> & {
  size?: number | string
  strokeWidth?: number
}

export type IconComponent = ReturnType<typeof make>

function make(icon: IconSvgElement, name: string) {
  const Icon = forwardRef<SVGSVGElement, IconProps>(
    ({ size = 24, strokeWidth = 1.75, ...props }, ref) => (
      <HugeiconsIcon
        ref={ref}
        icon={icon}
        size={size}
        strokeWidth={strokeWidth}
        aria-hidden={props["aria-label"] ? undefined : true}
        {...props}
      />
    )
  )
  Icon.displayName = name
  return Icon
}

export const AlertCircle = make(AlertCircleIcon, "AlertCircle")
export const ArrowDown = make(ArrowDown02Icon, "ArrowDown")
export const ArrowLeft = make(ArrowLeft02Icon, "ArrowLeft")
export const ArrowRight = make(ArrowRight02Icon, "ArrowRight")
export const ArrowUp = make(ArrowUp02Icon, "ArrowUp")
export const ArrowUpDown = make(ArrowUpDownIcon, "ArrowUpDown")
export const ArrowUpRight = make(ArrowUpRight01Icon, "ArrowUpRight")
export const BarChart3 = make(Analytics01Icon, "BarChart3")
export const Bold = make(TextBoldIcon, "Bold")
export const Boxes = make(PackageOpenIcon, "Boxes")
export const Check = make(Tick02Icon, "Check")
export const CheckCircle2 = make(CheckmarkCircle02Icon, "CheckCircle2")
export const ChevronDown = make(ArrowDown01Icon, "ChevronDown")
export const ChevronRight = make(ArrowRight01Icon, "ChevronRight")
export const ChevronUp = make(ArrowUp01Icon, "ChevronUp")
export const Circle = make(CircleIcon, "Circle")
export const CircleCheck = make(CheckmarkCircle02Icon, "CircleCheck")
export const CreditCard = make(CreditCardIcon, "CreditCard")
export const Download = make(Download04Icon, "Download")
export const ExternalLink = make(LinkSquare02Icon, "ExternalLink")
export const Eye = make(ViewIcon, "Eye")
export const EyeOff = make(ViewOffIcon, "EyeOff")
export const FileText = make(File01Icon, "FileText")
export const Filter = make(FilterHorizontalIcon, "Filter")
export const Gift = make(GiftIcon, "Gift")
export const Globe2 = make(Globe02Icon, "Globe2")
export const Heading2 = make(Heading02Icon, "Heading2")
export const History = make(Clock01Icon, "History")
export const Home = make(Home01Icon, "Home")
export const Image = make(Image01Icon, "Image")
export const ImagePlus = make(ImageAdd01Icon, "ImagePlus")
export const Italic = make(TextItalicIcon, "Italic")
export const Landmark = make(BankIcon, "Landmark")
export const Layers = make(Layers01Icon, "Layers")
export const Link2 = make(Link01Icon, "Link2")
export const List = make(LeftToRightListBulletIcon, "List")
export const ListOrdered = make(LeftToRightListNumberIcon, "ListOrdered")
export const Lock = make(SquareLock02Icon, "Lock")
export const Mail = make(Mail01Icon, "Mail")
export const MapPin = make(Location01Icon, "MapPin")
export const MessageCircle = make(MessageMultiple01Icon, "MessageCircle")
export const Minus = make(MinusSignIcon, "Minus")
export const Monitor = make(ComputerIcon, "Monitor")
export const MoreHorizontal = make(MoreHorizontalIcon, "MoreHorizontal")
export const MousePointerClick = make(Cursor01Icon, "MousePointerClick")
export const Package = make(PackageIcon, "Package")
export const PackagePlus = make(PackageAddIcon, "PackagePlus")
export const Paintbrush = make(PaintBrush01Icon, "Paintbrush")
export const Palette = make(PaintBoardIcon, "Palette")
export const PanelLeftClose = make(SidebarLeftIcon, "PanelLeftClose")
export const PanelLeftOpen = make(SidebarLeft01Icon, "PanelLeftOpen")
export const PenLine = make(PencilEdit01Icon, "PenLine")
export const Pencil = make(PencilEdit02Icon, "Pencil")
export const Percent = make(DiscountTag01Icon, "Percent")
export const Plus = make(Add01Icon, "Plus")
export const Redo2 = make(Redo02Icon, "Redo2")
export const RefreshCw = make(RefreshIcon, "RefreshCw")
export const RotateCcw = make(RotateLeft01Icon, "RotateCcw")
export const Save = make(FloppyDiskIcon, "Save")
export const Search = make(Search01Icon, "Search")
export const ShieldCheck = make(SecurityCheckIcon, "ShieldCheck")
export const ShoppingBag = make(ShoppingBag01Icon, "ShoppingBag")
export const SlidersHorizontal = make(FilterHorizontalIcon, "SlidersHorizontal")
export const Smartphone = make(SmartPhone01Icon, "Smartphone")
export const Sparkles = make(SparklesIcon, "Sparkles")
export const Store = make(Store01Icon, "Store")
export const Tablet = make(Tablet01Icon, "Tablet")
export const Tag = make(Tag01Icon, "Tag")
export const Trash2 = make(Delete02Icon, "Trash2")
export const TrendingDown = make(ChartDecreaseIcon, "TrendingDown")
export const TrendingUp = make(ChartIncreaseIcon, "TrendingUp")
export const Truck = make(DeliveryTruck01Icon, "Truck")
export const Upload = make(Upload04Icon, "Upload")
export const X = make(Cancel01Icon, "X")
export const Coins = make(Coins01Icon, "Coins")
export const Crown = make(CrownIcon, "Crown")
export const Settings = make(Settings02Icon, "Settings")
export const Bell = make(Notification03Icon, "Bell")
export const Copy = make(Copy01Icon, "Copy")
export const Info = make(InformationCircleIcon, "Info")
export const AlertTriangle = make(Alert02Icon, "AlertTriangle")
export const Calendar = make(Calendar03Icon, "Calendar")
export const Users = make(UserMultiple02Icon, "Users")
export const LogOut = make(Logout01Icon, "LogOut")
export const Moon = make(Moon02Icon, "Moon")
export const Sun = make(Sun03Icon, "Sun")
export const Loader = make(Loading03Icon, "Loader")
export const ChevronLeft = make(ArrowLeft01Icon, "ChevronLeft")
export const Star = make(StarIcon, "Star")
export const GripVertical = make(DragDropVerticalIcon, "GripVertical")
export const Zap = make(FlashIcon, "Zap")
export const ShoppingCart = make(ShoppingCart01Icon, "ShoppingCart")
export const Receipt = make(Invoice01Icon, "Receipt")
export const Wallet = make(Wallet01Icon, "Wallet")
export const Rocket = make(Rocket01Icon, "Rocket")
export const Grid = make(GridViewIcon, "Grid")
export const Megaphone = make(Megaphone01Icon, "Megaphone")
export const UploadCloud = make(CloudUploadIcon, "UploadCloud")
export const Undo2 = make(Undo02Icon, "Undo2")
export const Archive = make(ArchiveIcon, "Archive")
export const Folder = make(Folder01Icon, "Folder")
export const Send = make(SentIcon, "Send")
export const Share = make(Share08Icon, "Share")
export const Link = make(Link01Icon, "Link")
export const Clock = make(Clock01Icon, "Clock")
export const PlusCircle = make(AddCircleIcon, "PlusCircle")
export const HelpCircle = make(HelpCircleIcon, "HelpCircle")
export const Code = make(SourceCodeIcon, "Code")
export const BookOpen = make(BookOpen01Icon, "BookOpen")
export const Keyboard = make(KeyboardIcon, "Keyboard")
export const Changelog = make(NewReleasesIcon, "Changelog")
export const LayoutTop = make(LayoutTopIcon, "LayoutTop")
export const LayoutBottom = make(LayoutBottomIcon, "LayoutBottom")
export const GridView = make(GridViewIcon, "GridView")
export const TextBlock = make(TextIcon, "TextBlock")
export const Unfold = make(UnfoldMoreIcon, "Unfold")
export const ExitEditor = make(Logout03Icon, "ExitEditor")
export const DragHandle = make(DragDropVerticalIcon, "DragHandle")
export const TextFont = make(TextFontIcon, "TextFont")
export const LayoutSection = make(Layout01Icon, "LayoutSection")
export const UserCircle = make(UserCircleIcon, "UserCircle")
export const Cable = make(CableIcon, "Cable")
export const Plug = make(Plug02Icon, "Plug")
export const Unplug = make(UnplugIcon, "Unplug")
export const Heart = make(FavouriteIcon, "Heart")
export const UserRound = make(UserIcon, "UserRound")
export const Menu = make(Menu01Icon, "Menu")
export const AlignLeft = make(TextAlignLeftIcon, "AlignLeft")
export const AlignCenter = make(TextAlignCenterIcon, "AlignCenter")
export const AlignRight = make(TextAlignRightIcon, "AlignRight")
export const CaseUpper = make(TextAllCapsIcon, "CaseUpper")
export const Magnet = make(MagnetIcon, "Magnet")
export const Gem = make(DiamondIcon, "Gem")
export const ImageOff = make(ImageNotFound01Icon, "ImageOff")
export const Pipette = make(ColorPickerIcon, "Pipette")
export const Cursor = make(CursorPointer01Icon, "Cursor")
export const Shirt = make(TShirtIcon, "Shirt")
export const Laptop = make(LaptopIcon, "Laptop")
export const Perfume = make(PerfumeIcon, "Perfume")
export const Utensils = make(Restaurant01Icon, "Utensils")
export const Sofa = make(Sofa01Icon, "Sofa")
export const Football = make(FootballIcon, "Football")
export const Briefcase = make(Briefcase01Icon, "Briefcase")
export const BadgeCheck = make(CheckmarkBadge01Icon, "BadgeCheck")
