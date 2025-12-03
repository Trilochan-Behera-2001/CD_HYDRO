import React, { useState, useEffect } from "react";
import { toast } from "react-toastify";
import api from "../../Api/Api";
import { encryptPayload } from "../../utils/encrypt";
import useAuthStore from "../../store/Store";
import "./CreateFileSimplified.css";
import { useNavigate } from "react-router-dom";

const CreateFileSimplified = () => {
   const navigate = useNavigate();
  const [vertical, setVertical] = useState("");
  const [officeLocation, setOfficeLocation] = useState("");
  const [workArea, setWorkArea] = useState("");
  const [series, setSeries] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [isConfidential, setIsConfidential] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState({
    vertical: false,
    officeLocation: false,
    workArea: false,
    subject: false,
    description: false
  });

  // State for dynamic dropdown data
  const [verticals, setVerticals] = useState([]);
  const [officeLocations, setOfficeLocations] = useState([]);
  const [workAreas, setWorkAreas] = useState([]);
  const [seriesList, setSeriesList] = useState([]);
  const [loading, setLoading] = useState({
    verticals: true,
    officeLocations: true,
    workAreas: false,
    series: false
  });

  // Fetch initial dropdown data on component mount
  useEffect(() => {
    console.log("🔄 Component mounted, fetching dropdown data...");
    fetchInitialDropdownData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch office locations when vertical is selected or on init
  const fetchOfficeLocations = async (verticalId) => {
    if (!verticalId) {
      setOfficeLocations([]);
      setOfficeLocation("");
      setLoading(prev => ({ ...prev, officeLocations: false }));
      return;
    }

    const token = useAuthStore.getState().token;
    if (!token) {
      toast.error("Authentication token not found");
      setOfficeLocations([]);
      setOfficeLocation("");
      setLoading(prev => ({ ...prev, officeLocations: false }));
      return;
    }

    const headers = {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    };

    try {
      setLoading(prev => ({ ...prev, officeLocations: true }));
      console.log(`🔄 Fetching office locations for vertical ID: ${verticalId}`);

      // Matches backend path-style endpoint: /file/dropdown/office-locations/{verticalId}
      const res = await api.get(`/file/dropdown/office-locations/${verticalId}`, { headers })
        .catch(err => {
          console.error("❌ Error fetching office locations:", err);
          return { data: [] };
        });

      const officeLocationsData = res?.data || [];

      // Normalize to { id, name } shape expected by UI
      const normalized = officeLocationsData.map(d => ({
        id: d.id ?? d.officeLocationId ?? d.office_location_id,
        name: d.name ?? d.officeLocationName ?? d.office_location_name
      }));

      setOfficeLocations(normalized);
      setOfficeLocation(""); // reset selection when vertical changes
      setLoading(prev => ({ ...prev, officeLocations: false }));
      console.log(`✅ Loaded ${normalized.length} office locations`);
    } catch (err) {
      console.error("❌ Error fetching office locations:", err);
      toast.error("Failed to load office locations");
      setOfficeLocations([]);
      setOfficeLocation("");
      setLoading(prev => ({ ...prev, officeLocations: false }));
    }
  };

  const fetchInitialDropdownData = async () => {
    const token = useAuthStore.getState().token;

    if (!token) {
      toast.error("Authentication token not found");
      return;
    }

    const headers = {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    };

    try {
      console.log("🚀 Fetching vertical list...");

      // 1️⃣ FIRST — Fetch Verticals
      const verticalsRes = await api.get("/file/dropdown/verticals", { headers })
        .catch(err => {
          console.error("❌ Error fetching verticals:", err);
          return { data: [] };
        });

      const verticalData = verticalsRes.data || [];
      // Normalize verticals to { id, name } if backend differs
      const normalizedVerticals = verticalData.map(v => ({
        id: v.id ?? v.verticalId ?? v.vertical_id,
        name: v.name ?? v.verticalName ?? v.vertical_name
      }));

      setVerticals(normalizedVerticals);
      setLoading(prev => ({ ...prev, verticals: false }));

      if (normalizedVerticals.length === 0) {
        toast.error("Vertical list is empty");
        // Also clear office locations/work areas
        setOfficeLocations([]);
        setWorkAreas([]);
        setSeriesList([]);
        setLoading(prev => ({ ...prev, officeLocations: false, workAreas: false, series: false }));
        return;
      }

      // Don't automatically select the first vertical
      // Let the user choose
      console.log("✅ Initial dropdown data loaded successfully");
    } catch (error) {
      console.error("💥 Error fetching initial dropdown data:", error);
      toast.error("Failed to load form data");

      setLoading({
        verticals: false,
        officeLocations: false,
        workAreas: false,
        series: false
      });
    }
  };

  // Fetch work areas when vertical is selected
  const fetchWorkAreas = async (verticalId) => {
    if (!verticalId) {
      setWorkAreas([]);
      setWorkArea("");
      setSeriesList([]);
      setSeries("");
      return;
    }

    const token = useAuthStore.getState().token;
    const headers = { 
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    };

    try {
      setLoading(prev => ({ ...prev, workAreas: true }));
      console.log(`🔄 Fetching work areas for vertical ID: ${verticalId}`);

      const response = await api.get(`/file/dropdown/work-areas/${verticalId}`, { headers })
        .catch(err => {
          console.error("❌ Error fetching work areas:", err);
          return { data: [] };
        });

      const workAreasData = response.data || [];
      const normalized = workAreasData.map(d => ({
        id: d.id ?? d.workAreaId ?? d.work_area_id,
        name: d.name ?? d.workAreaName ?? d.work_area_name
      }));

      setWorkAreas(normalized);
      setWorkArea(""); // Reset work area selection
      setSeriesList([]); // Reset series list
      setSeries(""); // Reset series selection

      setLoading(prev => ({ ...prev, workAreas: false }));
      console.log(`✅ Loaded ${normalized.length} work areas`);
    } catch (error) {
      console.error("❌ Error fetching work areas:", error);
      setWorkAreas([]);
      setLoading(prev => ({ ...prev, workAreas: false }));
    }
  };

  // Fetch series when work area is selected
  const fetchSeries = async (workAreaId) => {
    if (!workAreaId) {
      setSeriesList([]);
      setSeries("");
      return;
    }

    const token = useAuthStore.getState().token;
    const headers = { 
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    };

    try {
      setLoading(prev => ({ ...prev, series: true }));
      console.log(`🔄 Fetching series for work area ID: ${workAreaId}`);

      const response = await api.get(`/file/dropdown/series/${workAreaId}`, { headers })
        .catch(err => {
          console.error("❌ Error fetching series:", err);
          return { data: [] };
        });

      const seriesData = response.data || [];
      const normalized = seriesData.map(d => ({
        id: d.id ?? d.seriesId ?? d.series_id,
        name: d.name ?? d.seriesName ?? d.series_name
      }));

      setSeriesList(normalized);
      setSeries(""); // Reset series selection

      setLoading(prev => ({ ...prev, series: false }));
      console.log(`✅ Loaded ${normalized.length} series`);
    } catch (error) {
      console.error("❌ Error fetching series:", error);

      // Fallback: try to get all series if specific endpoint fails
      try {
        const fallbackResponse = await api.get("/file/dropdown/series", { headers });
        const fallbackData = fallbackResponse.data || [];
        setSeriesList(fallbackData.map(d => ({
          id: d.id ?? d.seriesId ?? d.series_id,
          name: d.name ?? d.seriesName ?? d.series_name
        })));
        console.log("🔄 Using fallback series data");
      } catch (fallbackError) {
        console.error("❌ Fallback series fetch also failed:", fallbackError);
        setSeriesList([]);
      }
      
      setLoading(prev => ({ ...prev, series: false }));
    }
  };

  // Handle vertical change
  const handleVerticalChange = (e) => {
    const selectedVerticalId = e.target.value;
    setVertical(selectedVerticalId);

    // Reset form errors when field changes
    setFormErrors(prev => ({ ...prev, vertical: false }));

    // fetch dependent dropdowns for new vertical
    fetchWorkAreas(selectedVerticalId);
    fetchOfficeLocations(selectedVerticalId);

    // Reset dependent selections
    setWorkArea("");
    setOfficeLocation("");
    setSeriesList([]);
    setSeries("");
  };

  // Handle office location change
  const handleOfficeLocationChange = (e) => {
    setOfficeLocation(e.target.value);
    // Reset form errors when field changes
    setFormErrors(prev => ({ ...prev, officeLocation: false }));
  };

  // Handle work area change
  const handleWorkAreaChange = (e) => {
    const selectedWorkAreaId = e.target.value;
    setWorkArea(selectedWorkAreaId);
    // Reset form errors when field changes
    setFormErrors(prev => ({ ...prev, workArea: false }));
    fetchSeries(selectedWorkAreaId);
  };

  // Handle subject change
  const handleSubjectChange = (e) => {
    setSubject(e.target.value);
    // Reset form errors when field changes
    setFormErrors(prev => ({ ...prev, subject: false }));
  };

  // Handle description change
  const handleDescriptionChange = (e) => {
    setDescription(e.target.value);
    // Reset form errors when field changes
    setFormErrors(prev => ({ ...prev, description: false }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    
    // Validation
    let hasError = false;
    const errors = {
      vertical: !vertical,
      officeLocation: !officeLocation,
      workArea: !workArea,
      subject: !subject.trim(),
      description: !description.trim()
    };

    setFormErrors(errors);

    // Check if any field has an error
    if (Object.values(errors).some(error => error)) {
      hasError = true;
    }

    if (hasError) {
      toast.error("Please fill all required fields");
      return;
    }

    setIsSubmitting(true);

    const payload = {
      verticalId: vertical,
      officeLocationId: officeLocation,
      workAreaId: workArea,
      seriesId: series || null,
      subject: subject,
      description: description || null,
      isConfidential: isConfidential
    };

    try {
      const token = useAuthStore.getState().token;
      const encryptedMessage = encryptPayload(payload);
      const response = await api.post("/file/create-file-simplified", 
        { dataObject: encryptedMessage },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.outcome === true) {
        toast.success(response.data.message);
        navigate("/file");
        resetForm();
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      console.error("Error creating file:", error);
      toast.error("Failed to create file");
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setVertical("");
    setOfficeLocation("");
    setWorkArea("");
    setSeries("");
    setSubject("");
    setDescription("");
    setIsConfidential(false);
    setWorkAreas([]);
    setSeriesList([]);
    setOfficeLocations([]);
    setFormErrors({
      vertical: false,
      officeLocation: false,
      workArea: false,
      subject: false,
      description: false
    });
  };

  const generateFilename = () => {
    const timestamp = new Date().getTime();
    const random = Math.random().toString(36).substring(2, 8);
    return `FILE_${timestamp}_${random}`;
  };

  return (
    <div className={` create-file-container ${isSubmitting ? 'loading' : ''}`}>
      <h1 className="create-file-title">Create File</h1>
      
      <form onSubmit={handleSubmit}>
  {/* --------- 4 Fields in Single Row --------- */}
  <div className="d-flex flex-wrap w-100 mb-3">
    <div className="form-field flex-fill me-2" style={{ minWidth: "23%" }}>
      <h3 className="section-title required">Vertical</h3>
      <select
        value={vertical}
        onChange={handleVerticalChange}
        className={formErrors.vertical ? "error form-control" : "form-control"}
        disabled={loading.verticals}
      >
        <option value="">- Select Vertical -</option>
        {verticals.map((v) => (
          <option key={v.id} value={v.id}>{v.name}</option>
        ))}
      </select>
      {formErrors.vertical && <div className="error-message">Please select a vertical</div>}
    </div>

    <div className="form-field flex-fill me-2" style={{ minWidth: "23%" }}>
      <h3 className="section-title required">Office Location</h3>
      <select
        value={officeLocation}
        onChange={handleOfficeLocationChange}
        className={formErrors.officeLocation ? "error form-control" : "form-control"}
        disabled={loading.officeLocations || !vertical}
      >
        <option value="">- Select Office Location -</option>
        {officeLocations.map((l) => (
          <option key={l.id} value={l.id}>{l.name}</option>
        ))}
      </select>
      {formErrors.officeLocation && <div className="error-message">Please select an office location</div>}
    </div>

    <div className="form-field flex-fill me-2" style={{ minWidth: "23%" }}>
      <h3 className="section-title required">Work Area</h3>
      <select
        value={workArea}
        onChange={handleWorkAreaChange}
        className={formErrors.workArea ? "error form-control" : "form-control"}
        disabled={loading.workAreas || !vertical}
      >
        <option value="">- Select Work Area -</option>
        {workAreas.map((w) => (
          <option key={w.id} value={w.id}>{w.name}</option>
        ))}
      </select>
      {formErrors.workArea && <div className="error-message">Please select a work area</div>}
    </div>

    <div className="form-field flex-fill" style={{ minWidth: "23%" }}>
      <h3 className="section-title optional">Series</h3>
      <select
        value={series}
        onChange={(e) => setSeries(e.target.value)}
        className="form-control"
        disabled={loading.series || !workArea}
      >
        <option value="">- Select Series -</option>
        {seriesList.map((s) => (
          <option key={s.id} value={s.id}>{s.name}</option>
        ))}
      </select>
    </div>
  </div>

  <div className="section-divider"></div>

  {/* --------- 2 Textareas per Row --------- */}
  <div className="d-flex flex-wrap w-100 mb-3">
    <div className="text-area-field required flex-fill me-2" style={{ minWidth: "48%" }}>
      <h3 className="section-title required">Subject of File</h3>
      <textarea
        value={subject}
        onChange={handleSubjectChange}
        rows={3}
        className={formErrors.subject ? "error form-control" : "form-control"}
      />
      {formErrors.subject && <div className="error-message">Please enter a subject</div>}
    </div>

    <div className="text-area-field required flex-fill" style={{ minWidth: "48%" }}>
      <h3 className="section-title required">Description of File</h3>
      <textarea
        value={description}
        onChange={handleDescriptionChange}
        rows={3}
        className={formErrors.description ? "error form-control" : "form-control"}
      />
      {formErrors.description && <div className="error-message">Please enter a description</div>}
    </div>
  </div>

  <div className="section-divider"></div>

  {/* Confidential Section */}
  {/* <div className="d-flex align-items-center mb-3">
    <input
      type="checkbox"
      id="confidential"
      className="me-2"
      checked={isConfidential}
      onChange={(e) => setIsConfidential(e.target.checked)}
    />
    <label htmlFor="confidential">Mark as Confidential</label>
  </div> */}

  {/* System Generated Filename */}
  <div className="mb-3">
    <strong>System Generated Filename:</strong> <span>{generateFilename()}</span>
  </div>

  {/* Form Actions */}
  <div className="d-flex justify-content-end">
    <button
      type="submit"
      className="btn btn-primary me-2"
      disabled={isSubmitting}
    >
      {isSubmitting ? "Creating..." : "Create File"}
    </button>
    <button
      type="button"
      className="btn btn-secondary"
      onClick={resetForm}
      disabled={isSubmitting}
    >
      Cancel
    </button>
  </div>
</form>

    </div>
  );
};

export default CreateFileSimplified;