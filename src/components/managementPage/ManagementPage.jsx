import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./ManagementPage.css";
import fms from "../../assets/fms.png";
import dms from "../../assets/dms.png";
import kms from "../../assets/kms.png";
import { IoMdLogOut } from "react-icons/io";
import useAuthStore from "../../store/Store";
import useMenuStore from "../Sidebar/menuStore"; 
import { useQueryClient } from "@tanstack/react-query"; 

const ManagementPage = () => {
  const navigate = useNavigate();
  const [hoveredCard, setHoveredCard] = useState(null);

  const token = useAuthStore((state) => state.token) || sessionStorage.getItem("token");
  const clearAuth = useAuthStore((state) => state.clearAuth);
  const menuStore = useMenuStore();
  const queryClient = useQueryClient(); 

  const cards = [
    {
      id: "FMS",
      title: "FMS",
      subtitle: "File Management System",
      image: fms,
      cardClass: "card-fms",
    },
    {
      id: "KMS",
      title: "KMS",
      subtitle: "Knowledge Management System",
      image: kms,
      cardClass: "card-kms",
    },
    {
      id: "DMS",
      title: "DMS",
      subtitle: "Document Management System",
      image: dms,
      cardClass: "card-dms",
    },
  ];

const goToWelcome = (cardId) => {
  localStorage.setItem("selectedAppCode", cardId);  
  navigate("/welcome", { state: { selectedModule: cardId } });
};

  const handleLogout = () => {
    try {
      if (typeof clearAuth === "function") clearAuth();
      sessionStorage.removeItem("token");
      if (queryClient) {
        try {
          queryClient.invalidateQueries(["roles"]);
          queryClient.invalidateQueries(["menu"]);
          queryClient.clear();
        } catch (e) {
          console.warn("React Query cleanup failed:", e);
        }
      }
      navigate("/");
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  return (
    <div className="management_page">


      <button
        onClick={handleLogout}
        className="management-logout-btn"   // <- scoped class
        aria-label="Logout"
        title="Logout"
      >
        <IoMdLogOut className="icon-logout" />
      </button>

      <div className="container">
        <div className="row g-4">
          {cards.map((card) => (
            <div key={card.id} className="col-12 col-md-4">
              <div
                className={`management-card ${card.cardClass} ${
                  hoveredCard === card.id ? "hovered" : ""
                }`}
                onMouseEnter={() => setHoveredCard(card.id)}
                onMouseLeave={() => setHoveredCard(null)}
                onClick={() => goToWelcome(card.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    goToWelcome(card.id);
                  }
                }}
              >
                <div className="card-shine" />

                <div className="card-content">
                  <div className="d-flex align-items-center gap-4">
                    <div className="card-icon">
                      <img src={card.image} alt={card.title} />
                    </div>

                    <div className="card-text">
                      <h2 className="card-title">{card.title}</h2>
                    </div>
                  </div>
                  <div>
                    <p className="card-subtitle mt-3">{card.subtitle}</p>
                  </div>

                  <div className="card-arrow">
                    <svg
                      width="32"
                      height="32"
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      viewBox="0 0 24 24"
                    >
                      <path d="M13 7l5 5m0 0l-5 5m5-5H6" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ManagementPage;