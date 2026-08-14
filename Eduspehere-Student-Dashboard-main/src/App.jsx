import { RouterProvider } from "react-router-dom";
import { applicationRouter } from "./routes/route";
import { ViewingAsProvider } from "@/contexts/ViewingAsContext";

const App = () => {
  return (
    <ViewingAsProvider>
      <RouterProvider router={applicationRouter} />
    </ViewingAsProvider>
  );
};

export default App;
