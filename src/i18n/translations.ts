export type AppTheme = 'light' | 'dark';
export type AppLanguage = 'en' | 'km';

export function getNextTheme(current: AppTheme): AppTheme {
  return current === 'light' ? 'dark' : 'light';
}

export function getNextLanguage(current: AppLanguage): AppLanguage {
  return current === 'en' ? 'km' : 'en';
}

export function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_match, key: string) =>
    vars[key] !== undefined ? String(vars[key]) : `{${key}}`
  );
}

const EN = {
  // Common / Controls
  'theme.switchToDark': 'Dark',
  'theme.switchToLight': 'White',
  'theme.ariaToDark': 'Switch to dark theme',
  'theme.ariaToLight': 'Switch to white theme',
  'lang.english': 'EN',
  'lang.khmer': 'ខ្មែរ',
  'lang.ariaToggle': 'Switch language between English and Khmer',
  'common.loading': 'Loading {name}...',
  'common.close': 'Close',
  'common.cancel': 'Cancel',
  'common.or': 'or',

  // Navigation & Header
  'nav.home': 'Home',
  'nav.catalog': 'Catalog',
  'nav.categories': 'Categories',
  'nav.trackOrder': 'Track Order',
  'nav.options': 'Options',
  'nav.adminPortal': 'Admin Portal',
  'nav.login': 'Login',
  'nav.logout': 'Logout',
  'nav.loginOrCreate': 'Login / Create Account',
  'nav.cart': 'Cart ({count})',
  'nav.openMenu': 'Open navigation menu',
  'nav.closeMenu': 'Close navigation menu',

  // Shop Modes (Accessories Shop vs Account Shop)
  'shop.accessories.name': 'Accessories Shop',
  'shop.accessories.eyebrow': 'Curated Desk & Gaming Peripherals',
  'shop.accessories.title': 'Tactile gear built for focus and play.',
  'shop.accessories.subtitle': 'Mechanical keyboards, wireless gaming mice, stitched mousepads, and audio essentials ready to ship.',
  'shop.accessories.productsHeading': 'Featured Gear',
  'shop.accessories.productsSubtitle': 'Handpicked keyboards, mice, and desk accessories from live stock.',
  'shop.accessories.catalogTitle': 'Accessories Catalog',
  'shop.accessories.catalogSubtitle': 'Browse keyboards, mice, mousepads, headsets, and desk gear with live pricing and stock.',
  'shop.accessories.emptyDesc': 'Add keyboards, mice, mousepads, or accessories from the {storeName} Admin Console to display them here.',
  'shop.account.name': 'Account Shop',
  'shop.account.eyebrow': 'Instant Digital Accounts & Top-Ups',
  'shop.account.title': 'Game credits, keys & accounts delivered fast.',
  'shop.account.subtitle': 'Valorant, MLBB, Free Fire, Steam balance, gift cards, and verified antivirus & software licenses.',
  'shop.account.productsHeading': 'Featured Accounts & Credits',
  'shop.account.productsSubtitle': 'Popular game top-ups, Steam balance, gift cards, and software keys.',
  'shop.account.catalogTitle': 'Accounts & Digital Catalog',
  'shop.account.catalogSubtitle': 'Filter Valorant, MLBB, Free Fire, Steam balance, antivirus keys, gift cards, and software.',
  'shop.account.emptyDesc': 'Add game accounts, top-ups, gift cards, or software licenses from the {storeName} Admin Console to display them here.',

  // Home page
  'home.exploreCatalog': 'Explore Catalog',
  'home.viewAllCatalog': 'View Full Catalog',
  'home.viewAllCount': 'View all {count} items',

  // Options page
  'options.title': 'Options & Preferences',
  'options.subtitle': 'Customize appearance, language, display currency, and your account session.',
  'options.appearanceTitle': 'Appearance',
  'options.appearanceDesc': 'Switch between crisp white studio mode and matte dark mode.',
  'options.themeLight': 'White Theme',
  'options.themeLightDesc': 'Bright clean surfaces for daylight browsing.',
  'options.themeDark': 'Dark Theme',
  'options.themeDarkDesc': 'Deep charcoal canvas that reduces glare.',
  'options.languageTitle': 'Language',
  'options.languageDesc': 'Choose your preferred interface language.',
  'options.langEnDesc': 'English interface and labels.',
  'options.langKmDesc': 'Khmer interface (ភាសាខ្មែរ).',
  'options.currencyTitle': 'Display Currency',
  'options.currencyDesc': 'Current live rate: 1 USD = {rate} ៛.',
  'options.shopModeTitle': 'Active Store Style',
  'options.shopModeStaffHint': 'You can switch between Accessories Shop and Account Shop in the Admin Console.',
  'options.shopModeGuestHint': 'Configured by the store administrator.',
  'options.manageInAdmin': 'Change in Admin',
  'options.accountTitle': 'Account & Session',
  'options.signedInAs': 'Signed in as {name} ({email})',
  'options.notSignedIn': 'Not signed in. Log in to save orders and track purchases easily.',
  'options.supportTitle': 'Direct Support Desk',
  'options.activeBadge': 'Active',

  // Hero defaults
  'hero.eyebrow': 'Phnom Penh Workstation & Component Supply',
  'hero.title': 'Precision PC hardware, live showroom stock.',
  'hero.subtitle': 'Precision Workstations, Flagship GPUs & Custom Peripherals',
  'hero.ctaBrowse': 'Browse Hardware',
  'hero.ctaCompat': 'Build Compatibility Check',

  // Categories section
  'categories.heading': 'Browse by Category',
  'categories.count': '{count} categories',
  'categories.all': 'All Categories',

  // Catalog toolbar & filters
  'tab.all': 'All Products',
  'tab.featured': 'Featured',
  'tab.latest': 'Latest',
  'tab.bestSelling': 'Best-Selling',
  'tab.offers': 'Special Offers',
  'filter.searchPlaceholder': 'Search by product name, SKU, or model...',
  'filter.allBrands': 'All Brands',
  'filter.allConditions': 'All Conditions',
  'filter.maxPrice': 'Max Price (USD)',
  'filter.sortNewest': 'Sort: Newest',
  'filter.sortPriceAsc': 'Price: Low to High',
  'filter.sortPriceDesc': 'Price: High to Low',
  'filter.sortPopularity': 'Popularity',
  'filter.reset': 'Reset Filters',

  // Empty & product cards
  'catalog.emptyTitle': 'No products in catalog yet',
  'catalog.emptyDesc':
    'Products added from the {storeName} Admin Console will appear here in real time. Contact us directly on Telegram or phone for custom workstation quotes.',
  'catalog.noMatchTitle': 'No products match your current filters',
  'catalog.noMatchDesc': 'Try clearing search terms or switching back to all categories.',
  'product.inStock': '{count} in stock',
  'product.outOfStock': 'Out of stock',
  'product.outOfStockBtn': 'Out of Stock',
  'product.addToCart': 'Add to Cart',
  'product.specs': 'Specs',
  'product.quantity': 'Quantity',
  'product.inStockReady': 'In Stock — {count} units ready for dispatch',
  'product.currentlyOut': 'Currently Out of Stock',
  'product.techSpecs': 'Technical Specifications',
  'product.modelNumber': 'Model Number',
  'product.condition': 'Condition',
  'product.serialVerified': 'Serial Verified',
  'product.warrantyMonths': '{months}-Month Official Warranty',
  'product.warrantyInspection': 'Standard Hardware Inspection',
  'product.warrantyDefault': 'Covered against manufacturing defects.',
  'product.pickupNote': 'Same-day pickup at {address} or courier delivery across Phnom Penh.',
  'product.orderTelegram': 'Order via Telegram',
  'product.callPhone': 'Call {phone}',

  // Order Tracker & Contact Desk
  'track.title': 'Track Your Order',
  'track.desc': 'Enter your order code (for example, {code}) to inspect live confirmation and fulfillment status.',
  'track.placeholder': 'Enter Order Number (e.g. ORD-2026-4081)',
  'track.checking': 'Checking...',
  'track.checkStatus': 'Check Status',
  'track.status': 'Status: {status}',
  'track.customerTotal': 'Customer: {name} · Total:',
  'desk.title': 'Direct Support Desk',
  'desk.desc': 'Need stock confirmation, bulk pricing, or instant Telegram order support?',
  'desk.telegramHint': 'Fast support & stock desk',

  // Footer
  'footer.rights': '© {year} {storeName}. All prices synced in USD & KHR (1 USD = {rate} ៛).',
  'footer.catalog': 'Catalog',
  'footer.orderTracking': 'Order Tracking',

  // Cart & Checkout Drawer
  'cart.title': 'Your Cart ({count})',
  'cart.orderSubmitted': 'Order Submitted',
  'cart.received': 'Order {orderNumber} Received',
  'cart.receivedDesc': 'Our staff will confirm availability and contact you shortly via phone or Telegram.',
  'cart.orderRef': 'Order Reference',
  'cart.customer': 'Customer',
  'cart.phone': 'Phone',
  'cart.total': 'Order Total',
  'cart.continueBrowsing': 'Continue Browsing Hardware',
  'cart.emptyTitle': 'Your cart is empty',
  'cart.emptyDesc': 'Browse GPUs, CPUs, mechanical keyboards, and storage drives to start your build.',
  'cart.signInTitle': 'Sign In to Complete Checkout',
  'cart.signInDesc': 'Please sign in or create a customer account to purchase hardware from RX Gear.',
  'cart.each': 'each',
  'cart.deliveryHeading': 'Customer & Delivery Information',
  'cart.fullName': 'Full Name *',
  'cart.phoneLabel': 'Phone Number *',
  'cart.telegramLabel': 'Telegram Username',
  'cart.addressLabel': 'Delivery Address (Optional for Store Pickup)',
  'cart.addressPlaceholder': 'Street, Sangkat, Khan, City',
  'cart.notesLabel': 'Order Notes',
  'cart.notesPlaceholder': 'Assembly requests, preferred delivery window...',
  'cart.totalPayable': 'Total Payable',
  'cart.signedInHint': 'Signed in as {email}. Inventory is reserved upon administrator confirmation.',
  'cart.submitting': 'Submitting Order...',
  'cart.submit': 'Submit Order',
  'cart.loginPromptAdd': 'Please sign in or create an account before buying items in RX Gear.',

  // Customer Login Modal
  'auth.signInTitle': 'Sign in to RX Gear',
  'auth.registerTitle': 'Create Customer Account',
  'auth.subtitle': 'Sign in with your account or create a customer profile to place hardware orders.',
  'auth.tabSignIn': 'Sign In',
  'auth.tabRegister': 'Create Account',
  'auth.fullName': 'Full Name *',
  'auth.phone': 'Phone Number',
  'auth.email': 'Email Address *',
  'auth.password': 'Password *',
  'auth.passwordHintNew': 'At least 6 characters',
  'auth.passwordHint': 'Enter password',
  'auth.pleaseWait': 'Please wait...',
  'auth.createAndContinue': 'Create Account & Continue',
  'auth.google': 'Continue with Google',

  // Build Compatibility Modal
  'compat.title': 'Hardware Build & Compatibility Advisor',
  'compat.desc': 'Check socket matching, PSU ATX 3.0 headroom, memory profiles, and thermal fit against live inventory.',
  'compat.label': 'Components or Build Question',
  'compat.placeholder': 'Ask about socket, RAM, PSU wattage, or GPU clearance...',
  'compat.analyzing': 'Analyzing Live Hardware Specs...',
  'compat.run': 'Run Compatibility Check',

  // Admin Login & Shell
  'admin.consoleTitle': 'RX Gear Admin Console',
  'admin.consoleDesc': 'Authorized staff sign-in for store inventory, sales, and storefront management.',
  'admin.verifying': 'Verifying administrator session...',
  'admin.emailLabel': 'Email Address',
  'admin.emailPlaceholder': 'Enter staff or admin email',
  'admin.passwordLabel': 'Password',
  'admin.signingIn': 'Signing in...',
  'admin.signIn': 'Sign In',
  'admin.orContinue': 'or continue with',
  'admin.googleSignIn': 'Sign in with Google',
  'admin.checkingSession': 'Checking Session...',
  'admin.superSync': 'Super Admin Google Sync:',
  'admin.backToStore': 'Return to Public Storefront',
  'admin.openStore': 'Open Public Storefront',
  'admin.title': 'RX Gear Admin',
  'admin.breadcrumb': 'Admin',
  'admin.notifications': 'System Notifications',
  'admin.noNotifications': 'No notifications',
  'admin.permRequired': 'Staff Permission Required',
  'admin.permDesc':
    'Signed in as {email} ({roles}). Only authorized RX Gear staff or administrators can open the Admin Portal.',
  'admin.signOut': 'Sign Out',

  // Admin Modules
  'mod.dashboard': 'Dashboard',
  'mod.products': 'Products',
  'mod.categories': 'Categories',
  'mod.brands': 'Brands',
  'mod.inventory': 'Inventory',
  'mod.stock-movements': 'Stock Movements',
  'mod.sales': 'Sales',
  'mod.orders': 'Orders',
  'mod.losses': 'Lost & Damaged',
  'mod.customers': 'Customers',
  'mod.serials': 'Serial Numbers',
  'mod.warranties': 'Warranties',
  'mod.expenses': 'Expenses',
  'mod.reports': 'Reports',
  'mod.currency': 'Currency',
  'mod.front-store': 'Front Store',
  'mod.staff': 'Staff & Permissions',
  'mod.settings': 'Settings',
  'mod.panel-control': 'Panel Control',

  // Dashboard Overview
  'dash.totalProducts': 'Total Products',
  'dash.totalStockUnits': 'Total Stock Units',
  'dash.inventoryCost': 'Inventory Cost Value',
  'dash.estSelling': 'Est. Selling Value',
  'dash.totalSalesOrders': 'Total Sales & Orders',
  'dash.totalRevenue': 'Total Revenue',
  'dash.estGrossProfit': 'Est. Gross Profit',
  'dash.lostInventory': 'Lost Inventory Value',
  'dash.lowStock': 'Low-Stock Products',
  'dash.lowStockHint': 'At or below minimum stock threshold',
  'dash.outOfStock': 'Out-of-Stock Products',
  'dash.outOfStockHint': 'Zero units across showroom & warehouse',
  'dash.pendingOrders': 'Pending Storefront Orders',
  'dash.pendingOrdersHint': 'Awaiting admin stock confirmation',
  'dash.valuationChart': 'Inventory Cost Valuation by Category',
  'dash.topCategories': 'Top Categories',
  'dash.noInventoryData': 'No inventory data',
  'dash.units': 'units',
  'dash.restockWatchlist': 'Restock Watchlist',
  'dash.manageStock': 'Manage Stock →',
  'dash.allAboveThreshold': 'All products are above minimum stock thresholds.',
  'dash.recentMovements': 'Recent Stock Movements',
  'dash.viewFullLedger': 'View Full Ledger →',
  'dash.colSku': 'SKU',
  'dash.colProduct': 'Product',
  'dash.colStock': 'Stock',
  'dash.colMin': 'Min',
  'dash.colTimestamp': 'Timestamp',
  'dash.colType': 'Type',
  'dash.colPrev': 'Prev',
  'dash.colDelta': 'Delta',
  'dash.colNew': 'New',
  'dash.colStaff': 'Staff',
} as const;

export type TranslationKey = keyof typeof EN;

const KM: Record<TranslationKey, string> = {
  // Common / Controls
  'theme.switchToDark': 'ងងឹត',
  'theme.switchToLight': 'ស',
  'theme.ariaToDark': 'ប្តូរទៅផ្ទៃងងឹត',
  'theme.ariaToLight': 'ប្តូរទៅផ្ទៃស',
  'lang.english': 'EN',
  'lang.khmer': 'ខ្មែរ',
  'lang.ariaToggle': 'ប្តូរភាសារវាងអង់គ្លេស និងខ្មែរ',
  'common.loading': 'កំពុងផ្ទុក {name}...',
  'common.close': 'បិទ',
  'common.cancel': 'បោះបង់',
  'common.or': 'ឬ',

  // Navigation & Header
  'nav.home': 'ទំព័រដើម',
  'nav.catalog': 'ផលិតផល',
  'nav.categories': 'ប្រភេទទំនិញ',
  'nav.trackOrder': 'តាមដានការបញ្ជាទិញ',
  'nav.options': 'ការកំណត់',
  'nav.adminPortal': 'ផ្ទាំងគ្រប់គ្រង',
  'nav.login': 'ចូលគណនី',
  'nav.logout': 'ចាកចេញ',
  'nav.loginOrCreate': 'ចូលគណនី / បង្កើតគណនី',
  'nav.cart': 'កន្ត្រក ({count})',
  'nav.openMenu': 'បើកម៉ឺនុយ',
  'nav.closeMenu': 'បិទម៉ឺនុយ',

  // Shop Modes (Accessories Shop vs Account Shop)
  'shop.accessories.name': 'ហាងគ្រឿងបន្លាស់',
  'shop.accessories.eyebrow': 'គ្រឿងបន្លាស់កុំព្យូទ័រ និងឧបករណ៍លេងហ្គេម',
  'shop.accessories.title': 'ឧបករណ៍គុណភាពខ្ពស់\u200bសម្រាប់ការងារ និងការលេងហ្គេម។',
  'shop.accessories.subtitle': 'ក្ដារចុច Mechanical, កណ្ដុរឥតខ្សែ, បន្ទះកណ្ដុរ និង\u200bកាស\u200bគុណភាពខ្ពស់ មានក្នុងស្តុកស្រាប់។',
  'shop.accessories.productsHeading': 'ផលិតផលពេញនិយម',
  'shop.accessories.productsSubtitle': 'ក្ដារចុច កណ្ដុរ និងឧបករណ៍លើតុដែលជ្រើសរើសពិសេសពីស្តុកផ្ទាល់។',
  'shop.accessories.catalogTitle': 'បញ្ជីគ្រឿងបន្លាស់',
  'shop.accessories.catalogSubtitle': 'ស្វែងរកក្ដារចុច កណ្ដុរ បន្ទះកណ្ដុរ កាស និងគ្រឿងបន្លាស់ផ្សេងៗ។',
  'shop.accessories.emptyDesc': 'សូមបន្ថែមក្ដារចុច កណ្ដុរ បន្ទះកណ្ដុរ ឬគ្រឿងបន្លាស់ពីផ្ទាំងគ្រប់គ្រង {storeName} ដើម្បីបង្ហាញនៅទីនេះ។',
  'shop.account.name': 'ហាងគណនី និងកាតហ្គេម',
  'shop.account.eyebrow': 'គណនីហ្គេម កាតកូដ និងកម្មវិធីភ្លាមៗ',
  'shop.account.title': 'គណនីហ្គេម កាតកូដ និងកម្មវិធី\u200bផ្ញើជូនរហ័ស។',
  'shop.account.subtitle': 'Valorant, MLBB, Free Fire, Steam balance, Gift Card, Antivirus និង\u200bកម្មវិធី\u200bមានការធានា។',
  'shop.account.productsHeading': 'គណនី និងសេវាកម្មពេញនិយម',
  'shop.account.productsSubtitle': 'បញ្ចូលហ្គេម Steam balance, Gift Card និង License កម្មវិធី។',
  'shop.account.catalogTitle': 'បញ្ជីគណនី និងកាតឌីជីថល',
  'shop.account.catalogSubtitle': 'ស្វែងរក Valorant, MLBB, Free Fire, Steam balance, Antivirus, Gift Card និងកម្មវិធី។',
  'shop.account.emptyDesc': 'សូមបន្ថែមគណនីហ្គេម Gift Card ឬ License កម្មវិធីពីផ្ទាំងគ្រប់គ្រង {storeName} ដើម្បីបង្ហាញនៅទីនេះ។',

  // Home page
  'home.exploreCatalog': 'មើលបញ្ជីផលិតផល',
  'home.viewAllCatalog': 'មើលផលិតផលទាំងអស់',
  'home.viewAllCount': 'មើលទាំងអស់ ({count})',

  // Options page
  'options.title': 'ការកំណត់ និងជម្រើស',
  'options.subtitle': 'កំណត់ពណ៌ផ្ទៃ ភាសា រូបិយប័ណ្ណ និងគណនីរបស់អ្នក។',
  'options.appearanceTitle': 'រូបរាងផ្ទៃ',
  'options.appearanceDesc': 'ប្តូររវាងផ្ទៃសភ្លឺ និងផ្ទៃងងឹត។',
  'options.themeLight': 'ផ្ទៃស',
  'options.themeLightDesc': 'ផ្ទៃភ្លឺស្អាត ស្រួលមើលពេលថ្ងៃ។',
  'options.themeDark': 'ផ្ទៃងងឹត',
  'options.themeDarkDesc': 'ផ្ទៃងងឹតកាត់បន្ថយពន្លឺចាំងភ្នែក។',
  'options.languageTitle': 'ភាសា',
  'options.languageDesc': 'ជ្រើសរើសភាសាសម្រាប់គេហទំព័រ។',
  'options.langEnDesc': 'ភាសាអង់គ្លេស (English)។',
  'options.langKmDesc': 'ភាសាខ្មែរ។',
  'options.currencyTitle': 'រូបិយប័ណ្ណបង្ហាញ',
  'options.currencyDesc': 'អត្រាប្តូរប្រាក់បច្ចុប្បន្ន៖ 1 USD = {rate} ៛។',
  'options.shopModeTitle': 'ប្រភេទហាងបច្ចុប្បន្ន',
  'options.shopModeStaffHint': 'អ្នកអាចប្តូររវាង ហាងគ្រឿងបន្លាស់ និង ហាងគណនី នៅក្នុងផ្ទាំងគ្រប់គ្រង។',
  'options.shopModeGuestHint': 'កំណត់ដោយអ្នកគ្រប់គ្រងហាង។',
  'options.manageInAdmin': 'ប្តូរនៅផ្ទាំងគ្រប់គ្រង',
  'options.accountTitle': 'គណនីរបស់អ្នក',
  'options.signedInAs': 'បានចូលជា {name} ({email})',
  'options.notSignedIn': 'មិនទាន់ចូលគណនីទេ។ សូមចូលគណនីដើម្បីបញ្ជាទិញបានងាយស្រួល។',
  'options.supportTitle': 'ទំនាក់ទំនងផ្នែកជំនួយ',
  'options.activeBadge': 'កំពុងប្រើ',

  // Hero defaults
  'hero.eyebrow': 'ផ្គត់ផ្គង់កុំព្យូទ័រ និងគ្រឿងបន្លាស់នៅភ្នំពេញ',
  'hero.title': 'គ្រឿងបន្លាស់កុំព្យូទ័រ\u200bគុណភាពខ្ពស់ ស្តុកពិត\u200bក្នុងហាង។',
  'hero.subtitle': 'កុំព្យូទ័រ Workstation, កាតក្រាហ្វិក GPU និងឧបករណ៍បន្ថែមទំនើបៗ',
  'hero.ctaBrowse': 'មើលផលិតផល',
  'hero.ctaCompat': 'ពិនិត្យភាពត្រូវគ្នានៃគ្រឿង',

  // Categories section
  'categories.heading': 'រុករកតាមប្រភេទទំនិញ',
  'categories.count': '{count} ប្រភេទផលិតផល',
  'categories.all': 'ទាំងអស់',

  // Catalog toolbar & filters
  'tab.all': 'ផលិតផលទាំងអស់',
  'tab.featured': 'ពេញនិយម',
  'tab.latest': 'ថ្មីៗ',
  'tab.bestSelling': 'លក់ដាច់បំផុត',
  'tab.offers': 'ការបញ្ចុះតម្លៃ',
  'filter.searchPlaceholder': 'ស្វែងរកតាមឈ្មោះផលិតផល, SKU, ឬម៉ូដែល...',
  'filter.allBrands': 'ម៉ាកទាំងអស់',
  'filter.allConditions': 'ស្ថានភាពទាំងអស់',
  'filter.maxPrice': 'តម្លៃអតិបរមា (USD)',
  'filter.sortNewest': 'តម្រៀប៖ ថ្មីបំផុត',
  'filter.sortPriceAsc': 'តម្លៃ៖ ទាបទៅខ្ពស់',
  'filter.sortPriceDesc': 'តម្លៃ៖ ខ្ពស់ទៅទាប',
  'filter.sortPopularity': 'ពេញនិយម',
  'filter.reset': 'កំណត់ឡើងវិញ',

  // Empty & product cards
  'catalog.emptyTitle': 'មិនទាន់មានផលិតផលនៅក្នុងបញ្ជីនៅឡើយទេ',
  'catalog.emptyDesc':
    'ផលិតផលដែលបន្ថែមពីផ្ទាំងគ្រប់គ្រង {storeName} នឹងបង្ហាញនៅទីនេះភ្លាមៗ។ សូមទាក់ទងមកកាន់យើងតាម Telegram ឬទូរស័ព្ទសម្រាប់តម្លៃកុំព្យូទ័រផ្ទាល់។',
  'catalog.noMatchTitle': 'មិនមានផលិតផលត្រូវនឹងតម្រងស្វែងរករបស់អ្នកទេ',
  'catalog.noMatchDesc': 'សូមសាកល្បងលុបពាក្យស្វែងរក ឬត្រឡប់ទៅមើលប្រភេទទាំងអស់វិញ។',
  'product.inStock': 'នៅសល់ {count}',
  'product.outOfStock': 'អស់ស្តុក',
  'product.outOfStockBtn': 'អស់ស្តុក',
  'product.addToCart': 'ដាក់ចូលកន្ត្រក',
  'product.specs': 'ព័ត៌មានលម្អិត',
  'product.quantity': 'ចំនួន',
  'product.inStockReady': 'មានក្នុងស្តុក — នៅសល់ {count} គ្រឿង',
  'product.currentlyOut': 'បច្ចុប្បន្នអស់ស្តុក',
  'product.techSpecs': 'លក្ខណៈបច្ចេកទេស',
  'product.modelNumber': 'លេខម៉ូដែល',
  'product.condition': 'ស្ថានភាព',
  'product.serialVerified': 'ផ្ទៀងផ្ទាត់លេខស៊េរី',
  'product.warrantyMonths': 'ធានាផ្លូវការ {months} ខែ',
  'product.warrantyInspection': 'ការត្រួតពិនិត្យផលិតផលស្តង់ដារ',
  'product.warrantyDefault': 'ធានាលើបញ្ហាបច្ចេកទេសពីរោងចក្រ។',
  'product.pickupNote': 'អាចមកយកក្នុងថ្ងៃតែមួយនៅ {address} ឬដឹកជញ្ជូនទូទាំងភ្នំពេញ។',
  'product.orderTelegram': 'បញ្ជាទិញតាម Telegram',
  'product.callPhone': 'ទូរស័ព្ទ {phone}',

  // Order Tracker & Contact Desk
  'track.title': 'តាមដានការបញ្ជាទិញ',
  'track.desc': 'បញ្ចូលលេខកូដបញ្ជាទិញ (ឧទាហរណ៍ {code}) ដើម្បីពិនិត្យស្ថានភាពបញ្ជាក់ និងដឹកជញ្ជូន។',
  'track.placeholder': 'បញ្ចូលលេខកូដបញ្ជាទិញ (ឧ. ORD-2026-4081)',
  'track.checking': 'កំពុងពិនិត្យ...',
  'track.checkStatus': 'ពិនិត្យស្ថានភាព',
  'track.status': 'ស្ថានភាព៖ {status}',
  'track.customerTotal': 'អតិថិជន៖ {name} · សរុប៖',
  'desk.title': 'ទំនាក់ទំនងផ្នែកជំនួយផ្ទាល់',
  'desk.desc': 'ត្រូវការពិនិត្យស្តុក តម្លៃបោះដុំ ឬបញ្ជាក់ការបញ្ជាទិញតាម Telegram ភ្លាមៗ?',
  'desk.telegramHint': 'ផ្នែកប្រឹក្សា និងពិនិត្យស្តុករហ័ស',

  // Footer
  'footer.rights': '© {year} {storeName}។ តម្លៃគិតជា USD និង KHR (1 USD = {rate} ៛)។',
  'footer.catalog': 'ផលិតផល',
  'footer.orderTracking': 'តាមដានការបញ្ជាទិញ',

  // Cart & Checkout Drawer
  'cart.title': 'កន្ត្រកទំនិញ ({count})',
  'cart.orderSubmitted': 'បានដាក់ការបញ្ជាទិញ',
  'cart.received': 'បានទទួលការបញ្ជាទិញ {orderNumber}',
  'cart.receivedDesc': 'បុគ្គលិកយើងនឹងពិនិត្យស្តុក និងទាក់ទងទៅអ្នកក្នុងពេលឆាប់ៗតាមទូរស័ព្ទ ឬ Telegram។',
  'cart.orderRef': 'លេខយោងបញ្ជាទិញ',
  'cart.customer': 'អតិថិជន',
  'cart.phone': 'ទូរស័ព្ទ',
  'cart.total': 'តម្លៃសរុប',
  'cart.continueBrowsing': 'បន្តមើលផលិតផល',
  'cart.emptyTitle': 'កន្ត្រករបស់អ្នកទទេ',
  'cart.emptyDesc': 'ជ្រើសរើស GPU, CPU, ក្ដារចុច និងឧបករណ៍ផ្ទុកទិន្នន័យដើម្បីចាប់ផ្តើម។',
  'cart.signInTitle': 'សូមចូលគណនីដើម្បីបញ្ជាទិញ',
  'cart.signInDesc': 'សូមចូលគណនី ឬបង្កើតគណនីអតិថិជនដើម្បីទិញផលិតផលពី RX Gear។',
  'cart.each': 'ក្នុងមួយគ្រឿង',
  'cart.deliveryHeading': 'ព័ត៌មានអតិថិជន និងការដឹកជញ្ជូន',
  'cart.fullName': 'ឈ្មោះពេញ *',
  'cart.phoneLabel': 'លេខទូរស័ព្ទ *',
  'cart.telegramLabel': 'គណនី Telegram',
  'cart.addressLabel': 'អាសយដ្ឋានដឹកជញ្ជូន (មិនបាច់បំពេញបើមកយកនៅហាង)',
  'cart.addressPlaceholder': 'ផ្លូវ, សង្កាត់, ខណ្ឌ, រាជធានី/ខេត្ត',
  'cart.notesLabel': 'កំណត់ចំណាំ',
  'cart.notesPlaceholder': 'សំណើរដំឡើង, ម៉ោងដឹកជញ្ជូន...',
  'cart.totalPayable': 'សរុបត្រូវទូទាត់',
  'cart.signedInHint': 'បានចូលជា {email}។ ស្តុកនឹងត្រូវរក្សាទុកបន្ទាប់ពីបុគ្គលិកបញ្ជាក់។',
  'cart.submitting': 'កំពុងបញ្ជូនការបញ្ជាទិញ...',
  'cart.submit': 'ដាក់ការបញ្ជាទិញ',
  'cart.loginPromptAdd': 'សូមចូលគណនី ឬបង្កើតគណនីមុនពេលទិញផលិតផលនៅ RX Gear។',

  // Customer Login Modal
  'auth.signInTitle': 'ចូលគណនី RX Gear',
  'auth.registerTitle': 'បង្កើតគណនីអតិថិជន',
  'auth.subtitle': 'ចូលគណនី ឬបង្កើតគណនីអតិថិជនដើម្បីដាក់ការបញ្ជាទិញ។',
  'auth.tabSignIn': 'ចូលគណនី',
  'auth.tabRegister': 'បង្កើតគណនី',
  'auth.fullName': 'ឈ្មោះពេញ *',
  'auth.phone': 'លេខទូរស័ព្ទ',
  'auth.email': 'អ៊ីមែល *',
  'auth.password': 'ពាក្យសម្ងាត់ *',
  'auth.passwordHintNew': 'យ៉ាងតិច 6 តួអក្សរ',
  'auth.passwordHint': 'បញ្ចូលពាក្យសម្ងាត់',
  'auth.pleaseWait': 'សូមរង់ចាំ...',
  'auth.createAndContinue': 'បង្កើតគណនី និងបន្ត',
  'auth.google': 'បន្តជាមួយ Google',

  // Build Compatibility Modal
  'compat.title': 'ជំនួយការពិនិត្យភាពត្រូវគ្នានៃគ្រឿងកុំព្យូទ័រ',
  'compat.desc': 'ពិនិត្យ Socket, ថាមពល PSU ATX 3.0, RAM និងកំដៅដោយផ្អែកលើស្តុកពិត។',
  'compat.label': 'សំណួរអំពីគ្រឿងបន្លាស់ ឬការដំឡើង',
  'compat.placeholder': 'សួរអំពី Socket, RAM, កម្លាំងភ្លើង PSU ឬទំហំ GPU...',
  'compat.analyzing': 'កំពុងវិភាគលក្ខណៈបច្ចេកទេស...',
  'compat.run': 'ពិនិត្យភាពត្រូវគ្នា',

  // Admin Login & Shell
  'admin.consoleTitle': 'ផ្ទាំងគ្រប់គ្រង RX Gear',
  'admin.consoleDesc': 'ច្រកចូលសម្រាប់បុគ្គលិកដើម្បីគ្រប់គ្រងស្តុក ការលក់ និងគេហទំព័រ។',
  'admin.verifying': 'កំពុងផ្ទៀងផ្ទាត់គណនីអ្នកគ្រប់គ្រង...',
  'admin.emailLabel': 'អ៊ីមែល',
  'admin.emailPlaceholder': 'បញ្ចូលអ៊ីមែលបុគ្គលិក ឬអ្នកគ្រប់គ្រង',
  'admin.passwordLabel': 'ពាក្យសម្ងាត់',
  'admin.signingIn': 'កំពុងចូលគណនី...',
  'admin.signIn': 'ចូលគណនី',
  'admin.orContinue': 'ឬបន្តជាមួយ',
  'admin.googleSignIn': 'ចូលជាមួយ Google',
  'admin.checkingSession': 'កំពុងពិនិត្យគណនី...',
  'admin.superSync': 'គណនី Super Admin Google:',
  'admin.backToStore': 'ត្រឡប់ទៅគេហទំព័រលក់',
  'admin.openStore': 'បើកគេហទំព័រលក់',
  'admin.title': 'RX Gear គ្រប់គ្រង',
  'admin.breadcrumb': 'គ្រប់គ្រង',
  'admin.notifications': 'ការជូនដំណឹងប្រព័ន្ធ',
  'admin.noNotifications': 'មិនមានការជូនដំណឹងទេ',
  'admin.permRequired': 'ត្រូវការសិទ្ធិបុគ្គលិក',
  'admin.permDesc':
    'បានចូលជា {email} ({roles})។ មានតែបុគ្គលិក ឬអ្នកគ្រប់គ្រង RX Gear ប៉ុណ្ណោះដែលអាចបើកផ្ទាំងគ្រប់គ្រងបាន។',
  'admin.signOut': 'ចាកចេញ',

  // Admin Modules
  'mod.dashboard': 'ទំព័រដើម',
  'mod.products': 'ផលិតផល',
  'mod.categories': 'ប្រភេទ',
  'mod.brands': 'ម៉ាក',
  'mod.inventory': 'ស្តុកទំនិញ',
  'mod.stock-movements': 'ចលនាស្តុក',
  'mod.sales': 'ការលក់ POS',
  'mod.orders': 'ការបញ្ជាទិញ',
  'mod.losses': 'ខូចខាត និងបាត់បង់',
  'mod.customers': 'អតិថិជន',
  'mod.serials': 'លេខស៊េរី',
  'mod.warranties': 'ការធានា',
  'mod.expenses': 'ចំណាយ',
  'mod.reports': 'របាយការណ៍',
  'mod.currency': 'រូបិយប័ណ្ណ',
  'mod.front-store': 'រៀបចំគេហទំព័រ',
  'mod.staff': 'បុគ្គលិក និងសិទ្ធិ',
  'mod.settings': 'ការកំណត់',
  'mod.panel-control': 'គ្រប់គ្រងប្រព័ន្ធ',

  // Dashboard Overview
  'dash.totalProducts': 'ផលិតផលសរុប',
  'dash.totalStockUnits': 'ចំនួនស្តុកសរុប',
  'dash.inventoryCost': 'តម្លៃដើមស្តុក',
  'dash.estSelling': 'តម្លៃលក់ប៉ាន់ស្មាន',
  'dash.totalSalesOrders': 'ការលក់ និងបញ្ជាទិញ',
  'dash.totalRevenue': 'ចំណូលសរុប',
  'dash.estGrossProfit': 'ប្រាក់ចំណេញដុល',
  'dash.lostInventory': 'តម្លៃខូចខាត/បាត់បង់',
  'dash.lowStock': 'ផលិតផលជិតអស់ស្តុក',
  'dash.lowStockHint': 'ស្មើ ឬក្រោមកម្រិតអប្បបរមា',
  'dash.outOfStock': 'ផលិតផលអស់ស្តុក',
  'dash.outOfStockHint': 'គ្មានស្តុកនៅក្នុងហាង និងឃ្លាំង',
  'dash.pendingOrders': 'ការបញ្ជាទិញរង់ចាំបញ្ជាក់',
  'dash.pendingOrdersHint': 'រង់ចាំអ្នកគ្រប់គ្រងកាត់ស្តុក',
  'dash.valuationChart': 'តម្លៃដើមស្តុកតាមប្រភេទ',
  'dash.topCategories': 'ប្រភេទកំពូល',
  'dash.noInventoryData': 'មិនមានទិន្នន័យស្តុកទេ',
  'dash.units': 'គ្រឿង',
  'dash.restockWatchlist': 'បញ្ជីត្រូវបន្ថែមស្តុក',
  'dash.manageStock': 'គ្រប់គ្រងស្តុក →',
  'dash.allAboveThreshold': 'ផលិតផលទាំងអស់នៅលើសកម្រិតស្តុកអប្បបរមា។',
  'dash.recentMovements': 'ចលនាស្តុកថ្មីៗ',
  'dash.viewFullLedger': 'មើលកំណត់ត្រាទាំងអស់ →',
  'dash.colSku': 'SKU',
  'dash.colProduct': 'ផលិតផល',
  'dash.colStock': 'ស្តុក',
  'dash.colMin': 'អប្បបរមា',
  'dash.colTimestamp': 'ពេលវេលា',
  'dash.colType': 'ប្រភេទ',
  'dash.colPrev': 'មុន',
  'dash.colDelta': 'បម្រែបម្រួល',
  'dash.colNew': 'ថ្មី',
  'dash.colStaff': 'បុគ្គលិក',
};

export const TRANSLATIONS: Record<AppLanguage, Record<TranslationKey, string>> = {
  en: EN,
  km: KM,
};

const CATEGORY_KM: Record<string, string> = {
  keyboard: 'ក្ដារចុច (Keyboard)',
  mouse: 'កណ្ដុរ (Mouse)',
  ram: 'រ៉េម (RAM)',
  cpu: 'CPU',
  gpu: 'កាតក្រាហ្វិក (GPU)',
  motherboard: 'Motherboard',
  laptop: 'កុំព្យូទ័រយួរដៃ',
  'pc-case': 'ធុងកុំព្យូទ័រ (Case)',
  monitor: 'អេក្រង់ (Monitor)',
  speaker: 'បាស (Speaker)',
  headset: 'កាស (Headset)',
  ssd: 'SSD',
  hdd: 'HDD',
  'power-supply': 'Power Supply',
  'cpu-cooler': 'កង្ហារ CPU',
  fans: 'កង្ហារធុង',
  accessories: 'គ្រឿងបន្ថែម',
  other: 'ផ្សេងៗ',
};

const CONDITION_KM: Record<string, string> = {
  'Brand New': 'ថ្មីសន្លាង',
  'Open Box': 'បើកប្រអប់',
  Refurbished: 'កែច្នៃឡើងវិញ',
  Used: 'មួយទឹក',
};

const STATUS_KM: Record<string, string> = {
  Pending: 'រង់ចាំបញ្ជាក់',
  Confirmed: 'បានបញ្ជាក់',
  Processing: 'កំពុងរៀបចំ',
  Completed: 'បានបញ្ចប់',
  Cancelled: 'បានបោះបង់',
};

const DEFAULT_TEXT_TO_KEY: Record<string, TranslationKey> = {
  Catalog: 'nav.catalog',
  Categories: 'nav.categories',
  'Track Order': 'nav.trackOrder',
  'Browse Hardware': 'hero.ctaBrowse',
  'Build Compatibility Check': 'hero.ctaCompat',
  'Phnom Penh Workstation & Component Supply': 'hero.eyebrow',
  'Precision PC hardware, live showroom stock.': 'hero.title',
  'Precision Workstations, Flagship GPUs & Custom Peripherals': 'hero.subtitle',
};

export function translate(
  lang: AppLanguage,
  key: TranslationKey,
  vars?: Record<string, string | number>
): string {
  const dict = TRANSLATIONS[lang] || TRANSLATIONS.en;
  return interpolate(dict[key] || TRANSLATIONS.en[key] || key, vars);
}

export function translateCategory(lang: AppLanguage, slug: string, fallbackName: string): string {
  if (lang !== 'km') return fallbackName;
  return CATEGORY_KM[slug] || fallbackName;
}

export function translateCondition(lang: AppLanguage, condition: string): string {
  if (lang !== 'km') return condition;
  return CONDITION_KM[condition] || condition;
}

export function translateOrderStatus(lang: AppLanguage, status: string): string {
  if (lang !== 'km') return status;
  return STATUS_KM[status] || status;
}

export function translateDefaultCopy(lang: AppLanguage, text: string): string {
  if (lang !== 'km') return text;
  const key = DEFAULT_TEXT_TO_KEY[text.trim()];
  return key ? KM[key] : text;
}
