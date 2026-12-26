// What Decky's finders can see of Steam's modules; tests push into it.
export const steamExports = [];
export const findModuleExport = (filter) => steamExports.find(filter);
export const findVar = undefined; // Decky 3
// Navigation records where the plugin tried to go.
export const navigated = [];
export const Navigation = {
  Navigate: (p) => navigated.push(p),
  NavigateBack() {},
  CloseSideMenus() {},
  NavigateToExternalWeb: (u) => navigated.push(u),
};
