// import { TabList, Tabs, TabSlot, TabTrigger } from "expo-router/ui";

// export default function AppTabs() {
//   return (
//     <Tabs>
//       <TabSlot />

//       <TabList>
//         <TabTrigger name="household" href="/household">
//           Profil
//         </TabTrigger>
//       </TabList>
//     </Tabs>
//   );
// }

import { TabList, Tabs, TabSlot, TabTrigger } from "expo-router/ui";

export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot />

      <TabList>
        <TabTrigger name="statistics" href="/statistics">
          Statistik
        </TabTrigger>

        <TabTrigger name="chores" href="/chores">
          Sysslor
        </TabTrigger>

        <TabTrigger name="household" href="/household">
          Profil
        </TabTrigger>
      </TabList>
    </Tabs>
  );
}
