import ErrorBoundary from "./components/ErrorBoundary";
import P0Workspace from "./pages/P0Workspace";

function App() {
  return (
    <ErrorBoundary>
      <P0Workspace />
    </ErrorBoundary>
  );
}

export default App;
