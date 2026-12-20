// import { NativeTabs } from "expo-router/native-tabs";
// import { useColorScheme } from "react-native";

// import { Colors } from "@/constants/theme";

// export default function AppTabs() {
//   const scheme = useColorScheme();
//   const colors = Colors[scheme === "dark" ? "dark" : "light"];

//   return (
//     <NativeTabs
//       backgroundColor={colors.background}
//       indicatorColor={colors.backgroundElement}
//       labelStyle={{ selected: { color: colors.text } }}
//     >
//       <NativeTabs.Trigger name="household">
//         <NativeTabs.Trigger.Label>Profil</NativeTabs.Trigger.Label>

//         <NativeTabs.Trigger.Icon
//           sf="person.crop.circle"
//           drawable="ic_menu_myplaces"
//         />
//       </NativeTabs.Trigger>
//     </NativeTabs>
//   );
// }

import { NativeTabs } from "expo-router/native-tabs";
import { useColorScheme } from "react-native";

import { Colors } from "@/constants/theme";

export default function AppTabs() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === "dark" ? "dark" : "light"];

  return (
    <NativeTabs
      backgroundColor={colors.background}
      indicatorColor={colors.backgroundElement}
      labelStyle={{ selected: { color: colors.text } }}
    >
      <NativeTabs.Trigger name="statistics">
        <NativeTabs.Trigger.Label>Statistik</NativeTabs.Trigger.Label>

        <NativeTabs.Trigger.Icon
          sf={{
            default: "chart.pie",
            selected: "chart.pie.fill",
          }}
          src={require("@/assets/images/tabIcons/home.png")}
          renderingMode="template"
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="chores">
        <NativeTabs.Trigger.Label>Sysslor</NativeTabs.Trigger.Label>

        <NativeTabs.Trigger.Icon sf="checklist" drawable="ic_menu_agenda" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="household">
        <NativeTabs.Trigger.Label>Profil</NativeTabs.Trigger.Label>

        <NativeTabs.Trigger.Icon
          sf="person.crop.circle"
          drawable="ic_menu_myplaces"
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
