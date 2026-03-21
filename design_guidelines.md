# Design Guidelines: TrainerHub Mobile App

## 1. Brand Identity

**Purpose**: Empowers German personal trainers to professionally manage client nutrition and training schedules while providing clients with an intuitive daily tracking experience.

**Aesthetic Direction**: **Professional-Athletic** – Clean, confident, and performance-focused. Think premium fitness studio meets precision nutrition tracking. Not corporate-stiff, but purposeful and energizing. The design should inspire discipline and progress.

**Memorable Element**: **Progress Rings** – Circular progress indicators for daily nutrition goals (inspired by Apple Watch Activity rings) become the visual signature. These appear throughout the client experience, creating a consistent "complete the ring" motivation pattern.

## 2. Navigation Architecture

**Root Navigation**: Tab Navigation (Client View) / Stack-Only (Trainer View)

**Trainer Flow** (Stack-based until clients added):
- Login/Register → Trainer Dashboard → Client List → Individual Client Detail
- No tabs – trainers navigate hierarchically through their client roster

**Client Flow** (Tab Navigation):
- **Tab 1 (Heute/Today)**: Daily meal plan + tracking
- **Tab 2 (Hinzufügen/Add)**: Food search + barcode scanner (CENTER TAB with FAB)
- **Tab 3 (Profil/Profile)**: Nutrition summary, next appointment, settings

## 3. Screen Specifications

### TRAINER SCREENS

**T1. Login/Registration**
- Header: None (fullscreen branded)
- Layout: Scrollable form with logo at top
- Components: Email/password fields, Google Sign-In button, toggle between login/register
- Safe area: Top inset.top + 60, Bottom inset.bottom + 40

**T2. Trainer Dashboard (Brand Customization)**
- Header: Default with "Mein Studio" title, right button "Speichern"
- Layout: Scrollable form
- Components: Logo upload area (square, 200x200), color picker (primary brand color), client count summary card
- Safe area: Top 100, Bottom tabBarHeight + 24

**T3. Client List**
- Header: Transparent with search bar, right button "+" (add client)
- Layout: FlatList with pull-to-refresh
- Components: Client cards showing name, next appointment, adherence percentage
- Safe area: Top headerHeight + 24, Bottom inset.bottom + 24

**T4. Client Detail**
- Header: Default with client name, right button "Bearbeiten"
- Layout: Scrollable
- Components: Three section cards – "Ernährungsplan hochladen", "Messung hochladen", "Termine verwalten", QR code display
- Safe area: Top 100, Bottom inset.bottom + 24

### CLIENT SCREENS

**C1. Onboarding (QR Scan)**
- Header: None (fullscreen)
- Layout: Camera view with centered scanning reticle
- Components: QR scanner overlay, "Code scannen" instruction text
- Safe area: Full screen camera, UI elements inset.top + 40 / inset.bottom + 40

**C2. Heute (Today) – TAB 1**
- Header: Transparent with date selector, no buttons
- Layout: Scrollable with sticky section headers
- Components: Day progress rings (Calories, Protein) at top, meal sections (Frühstück, Snack 1, Mittagessen, etc.), recipe cards with checkboxes
- Safe area: Top headerHeight + 80, Bottom tabBarHeight + 24

**C3. Hinzufügen (Add Food) – TAB 2**
- Header: Transparent with search bar
- Layout: Scrollable search results OR camera view for barcode
- Components: Toggle "Suchen/Scannen", search results list, barcode scanner FAB
- Safe area: Top headerHeight + 24, Bottom tabBarHeight + 24

**C4. Profil (Profile) – TAB 3**
- Header: Transparent, no title, right button "Einstellungen"
- Layout: Scrollable
- Components: Nutrition summary card (weekly average), next appointment card, progress chart
- Safe area: Top headerHeight + 24, Bottom tabBarHeight + 24

## 4. Color Palette

**Primary**: #2D5BFF (Energetic blue – confident, trustworthy)
**Primary Dark**: #1E3A99 (For pressed states)
**Success**: #00C853 (Progress ring complete)
**Warning**: #FFB300 (Nutrition goal approaching)
**Surface**: #FFFFFF (Cards, backgrounds)
**Background**: #F8F9FA (Screen background)
**Text Primary**: #1A1A1A
**Text Secondary**: #757575
**Border**: #E0E0E0

## 5. Typography

**Font**: System fonts (SF Pro for iOS, Roboto for Android)
**Type Scale**:
- H1: 28/Bold (Screen titles)
- H2: 20/SemiBold (Section headers)
- Body: 16/Regular (Main content)
- Caption: 14/Regular (Secondary info)
- Label: 12/Medium (Input labels, badges)

## 6. Visual Design

- Tab bar: Floating style with subtle shadow (shadowOpacity: 0.10, shadowRadius: 2, shadowOffset: {width: 0, height: 2})
- Recipe cards: White background, 12px corner radius, 1px border (#E0E0E0)
- Checkboxes: Circular with animated checkmark, primary color when checked
- Progress rings: 8px stroke width, animated on data change
- FAB (Add Food button): 56x56 circle, primary color, centered on tab bar with shadow

## 7. Assets to Generate

**Filename**: app-icon.png  
**Description**: Circular progress ring (partial) in primary blue on white background, abstract and minimal  
**Where Used**: App icon on device home screen

**Filename**: splash-icon.png  
**Description**: Same as app icon design  
**Where Used**: Splash screen during app launch

**Filename**: empty-clients.png  
**Description**: Illustration of a clipboard with checkmark, soft blue tones, simplified linework  
**Where Used**: Trainer Client List when no clients added yet

**Filename**: empty-meals.png  
**Description**: Empty plate with fork/knife, minimalist outline style in gray  
**Where Used**: Client Heute tab when no meal plan uploaded

**Filename**: scanner-frame.png  
**Description**: Rounded square scanning frame overlay graphic in white with corners  
**Where Used**: QR code and barcode scanner screens

**Filename**: default-trainer-logo.png  
**Description**: Generic dumbbell icon in circle, monochrome gray  
**Where Used**: Trainer dashboard before custom logo uploaded, client app header