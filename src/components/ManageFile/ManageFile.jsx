import React, { useState, useEffect } from "react";
import { FaPlus, FaMinus } from "react-icons/fa6";
import "./ManageFile.css";
import useApiListStore from "./ApiListStore";
import api from "../../Api/Api";
import { encryptPayload } from "../../utils/encrypt";
import useAuthStore from "../../store/Store";
import NewRequest from "../NewRequest/NewRequest";
import RequestStatus from "../RequestStatus/RequestStatus";
import { toast } from "react-toastify";
import { Autocomplete, TextField, Button, MenuItem } from "@mui/material";
import {
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Typography,
  IconButton,
  Box,
} from "@mui/material";
// import Accordion from "react-bootstrap/Accordion";
import CompleteList from "../CompleteList/CompleteList";
import RemoveIcon from "@mui/icons-material/Remove";
import AddIcon from "@mui/icons-material/Add";
import { useNavigate } from "react-router-dom";

const ManageFile = () => {
  const [selectedRack, setSelectedRack] = useState(null);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [selectedCell, setSelectedCell] = useState(null);
  const [selectedActivity, setSelectedActivity] = useState("");
  const [selectedCustodian, setSelectedCustodian] = useState("");
  const [selectedFileModule, setSelectedFileModule] = useState("");
  const [selectedFileRTL, setSelectedFileRTL] = useState("");
  const [selectedOffice, setSelectedOffice] = useState("1");
  const [selectedDepartment, setSelectedDepartment] = useState("1"); // Set your default department ID
  const [isRoomSelected, setIsRoomSelected] = useState(false);
  const [formTitle, setFormTitle] = useState("");
  const [formKeyword, setFormKeyword] = useState("");
  const [formFileName, setFormFileName] = useState("");
  const [showModal, setShowModal] = useState(false);

  const [modalMessage, setModalMessage] = useState("");
  // console.log("formFileName:", formFileName);

  const [formSubject, setFormSubject] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [activeTab, setActiveTab] = useState("tab1");

  // const [activeKey, setActiveKey] = useState("1");

  const [expanded, setExpanded] = useState(false);
  const [expandedTab, setExpandedTab] = useState(true);

  const [roomData, setRoomData] = useState([]);
  const [rackData, setRackData] = useState([]);
  const [shouldRefreshNewRequest, setShouldRefreshNewRequest] = useState(false);
  const [currentRackCells, setCurrentRackCells] = useState(0);
  const naviget = useNavigate();

  const {
    activities,
    custodians,
    departments,
    fileModules,
    fileRelatedToList,
    office,
    fetchAllData,
  } = useApiListStore();

  useEffect(() => {
    fetchAllData();
  }, []);

  useEffect(() => {
    if (office.length > 0 && departments.length > 0) {
      setSelectedOffice(office[0].officeOrgId);
      setSelectedDepartment(departments[0].departmentId);
    }
  }, [office, departments]);

  useEffect(() => {
    const fetchRoomData = async () => {
      try {
        const token = useAuthStore.getState().token;

        const response = await api.get("/manage-room", {
          headers: { Authorization: `Bearer ${token}` },
        });
        setRoomData(response.data.data);
      } catch (error) {
        console.error("Error fetching room data:", error);
      }
    };
    fetchRoomData();
  }, []);

  useEffect(() => {
    const fetchRackData = async () => {
      if (!selectedRoom) {
        setRackData([]);
        return;
      }

      const payload = { docRoomId: selectedRoom };

      try {
        const token = useAuthStore.getState().token;
        const encryptedMessage = encryptPayload(payload);
        const response = await api.get("/manage-file-rack", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          params: {
            dataObject: encryptedMessage,
          },
        });
        console.log("Fetched Rack Data:", response.data.data);
        setRackData(response.data.data);
      } catch (error) {
        console.error("Error fetching rack data:", error);
        setRackData([]);
      }
    };

    fetchRackData();
  }, [selectedRoom]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);
    setSubmitError("");

    // Validate form fields
    if (!selectedOffice) return toast.error("Please select an office.");
    if (!selectedDepartment) return toast.error("Please select a department.");
    if (!selectedFileRTL)
      return toast.error("Please select a file related to.");
    if (!formTitle.trim()) return toast.error("Please enter a title.");
    if (!formSubject.trim()) return toast.error("Please enter a subject.");
    if (!formFileName.trim()) return toast.error("Please enter a file name.");
    if (!selectedCustodian) return toast.error("Please select a custodian.");
    if (!selectedFileModule) return toast.error("Please select a file module.");
    if (selectedRoom && !selectedRack)
      return toast.error("Please select rack.");
    if (selectedRoom && !selectedCell)
      return toast.error("Please select cell.");
    if (!selectedFileModule) return toast.error("Please select a file module.");

    const payload = {
      rackId: selectedRack,
      roomId: selectedRoom || null,
      noOfCell: selectedCell || null,
      departmentId: selectedDepartment,
      activityType: selectedActivity,
      custodian: selectedCustodian,
      fileModuleId: selectedFileModule,
      fileRelatedToId: selectedFileRTL,
      officeUniverId: selectedOffice,
      title: formTitle,
      keyword: formKeyword,
      fileName: formFileName,
      subject: formSubject,
    };
    console.log("Payload:", payload);

    try {
      const token = useAuthStore.getState().token;
      const encryptedMessage = encryptPayload(payload);

      const response = await api.post(
        "/file/create-file",
        { dataObject: encryptedMessage },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.data.outcome === true) {
        setModalMessage(response.data.message);
        toast.success(response.data.message);
        resetForm();
        setShouldRefreshNewRequest((prev) => !prev);
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      console.error("Error saving data:", error);
      toast.error("Failed to create file");
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setSelectedFileRTL(null);
    setFormTitle("");
    setFormSubject("");
    setFormFileName("");
    setFormKeyword("");
    setSelectedCustodian(null);
    setSelectedFileModule(null);
    setSelectedRack(null);
    setSelectedRoom(null);
    setSelectedCell(null);
    setSelectedActivity(null);
  };
  // const handleSelectChange = (setter, event) => {
  //   setter(event.target.value); // Update the state with the selected value
  // };
  const handleRackChange = (event, newValue) => {
    setSelectedRack(newValue ? newValue.rackId : "");
    setSelectedCell(null);

    if (newValue) {
      setCurrentRackCells(newValue.noOfCell);
    } else {
      setCurrentRackCells(0);
    }
  };

  const handleRoomChange = (event, newValue) => {
    setSelectedRoom(newValue ? newValue.docRoomId : "");
    setIsRoomSelected(!!newValue);
    setSelectedRack(null);
    setSelectedCell(null);
    setCurrentRackCells(0);
  };
  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
  };

  const handleExpandClick = () => {
    setExpanded(!expanded);
  };

  const handleExpandClickTab = () => {
    setExpandedTab(!expandedTab);
  };
  const handleSelectChange = (event) => {
    const selectedActivity = event.target.value;
    setSelectedActivity(selectedActivity);

    if (!activities || activities.length === 0) {
      console.error("Activities data is still loading or empty.");
      return;
    }

    const selectedActivityObj = Array.isArray(activities)
      ? activities.find(
          (activity) => activity.activityId === Number(selectedActivity)
        )
      : null; // If activities is not an array, return null or handle as needed

    console.log("Selected Activity Object:", selectedActivityObj);

    if (formTitle && formSubject && selectedActivityObj) {
      setFormFileName(
        `${formTitle}/${formSubject}/${selectedActivityObj.activityName}`
      );
    } else {
      setFormFileName("");
    }
  };

  const handleTitleChange = (e) => {
    const newTitle = e.target.value;
    setFormTitle(newTitle);
    
    // Call handleSelectChange with the current activity value
    if (selectedActivity) {
      handleSelectChange({ target: { value: selectedActivity } });
    }
  };

  const handleSubjectChange = (e) => {
    const newSubject = e.target.value;
    setFormSubject(newSubject);
    
    // Call handleSelectChange with the current activity value
    if (selectedActivity) {
      handleSelectChange({ target: { value: selectedActivity } });
    }
  };

  return (
    <div>

      <Box>
        <Accordion
          expanded={expandedTab}
          sx={{ boxShadow: 3, marginTop: 3,}}
          className="mt-3"
        >
          <AccordionSummary
            // expandIcon={
            //   <IconButton
            //     onClick={handleExpandClickTab}
            //     sx={{
            //       backgroundColor: "#1a5f6a",
            //       color: "#fff",
            //       width: "30px",
            //       height:"30px",
            //       "&:hover": {
            //         backgroundColor: "#207785",
            //       },
            //     }}
            //   >
            //     {expandedTab ? <RemoveIcon /> : <AddIcon />}
            //   </IconButton>
            // }
            aria-controls="panel1a-content"
            id="panel1a-header"
            sx={{
              backgroundColor: "#e9ecef",
              borderBottom: "1px solid #1a5f6a",
            }}
          >
            <Typography variant="h6">File List</Typography>
          </AccordionSummary>
          <AccordionDetails
            sx={{
              backgroundColor: "#fafafa",
              p: 3,
              borderRadius: "0 0 10px 10px",
            }}
          >
            <Box>
              <ul className="nav nav-tabs" role="tablist">
                <li className="nav-item">
                  <button
                    className={`nav-link ${
                      activeTab === "tab1" ? "active" : ""
                    }`}
                    onClick={() => handleTabChange("tab1")}
                  >
                    Pending Actions
                  </button>
                </li>
                <li className="nav-item">
                  <button
                    className={`nav-link ${
                      activeTab === "tab2" ? "active" : ""
                    }`}
                    onClick={() => handleTabChange("tab2")}
                  >
                    View Status
                  </button>
                </li>
                <li className="nav-item">
                  <button
                    className={`nav-link ${
                      activeTab === "tab3" ? "active" : ""
                    }`}
                    onClick={() => handleTabChange("tab3")}
                  >
                    All Activity
                  </button>
                </li>
              </ul>

              <div className="tab-content mt-3">
                {activeTab === "tab1" && (
                  <div className="tab-pane fade show active">
                    <NewRequest
                      handelRefecthNew={shouldRefreshNewRequest}
                      onSwitchTab={() => handleTabChange("tab3")}
                    />
                  </div>
                )}

                {activeTab === "tab2" && (
                  <div className="tab-pane fade show active">
                    <RequestStatus onSwitchTab={() => handleTabChange("tab1")}/>
                  </div>
                )}

                {activeTab === "tab3" && (
                  <div className="tab-pane fade show active">
                    <CompleteList onSwitchTab={() => handleTabChange("tab1")}/>
                  </div>
                )}
              </div>
            </Box>
          </AccordionDetails>
        </Accordion>
      </Box>
    </div>
  );
};

export default ManageFile;
