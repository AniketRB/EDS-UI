import LoadingSpinner from "./LoadingSpinner";


const SurfaceLoadingSpinner = () => {
  return (
    <div className="fixed inset-0 flex items-center justify-center bg-black/70 z-50">
      <div className="flex items-center gap-2 p-4 bg-white rounded-lg shadow-lg">
        <LoadingSpinner />
      </div>
    </div>
  );
};

export default SurfaceLoadingSpinner;
