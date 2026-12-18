
import "../styles/sidebar.css";

function Sidebar({ activeItem = "Home" }) {

  const weeks = [
    { id: 1, title: "Python & Efficiency" },
    { id: 2, title: "Searching & Sorting" },
    { id: 3, title: "Data Structures" },
    { id: 4, title: "Graph Algorithms" },
    { id: 5, title: "Shortest Paths & MST" },
    { id: 6, title: "Trees & Heaps" },
    { id: 7, title: "AVL & Greedy" },
    { id: 8, title: "Divide & Conquer" },
    { id: 9, title: "Dynamic Programming" },
    { id: 11, title: "Complexity & Flow Networks" }
  ];

  return (
    <aside className="sidebar">

      {/* Brand section */}
      <div className="sidebar-brand">
        <h2>AlgoPath</h2>
        <p>Learn. Code. Master.</p>
      </div>

      {/* Main navigation */}
      <nav className="sidebar-navigation">

        <p className="sidebar-heading">MENU</p>

        <a
          href="#home"
          className={
            activeItem === "Home"
              ? "sidebar-link active"
              : "sidebar-link"
          }
        >
          <span>⌂</span>
          Home
        </a>

        <p className="sidebar-heading">COURSE CONTENT</p>

        {weeks.map((week) => (
          <a
            key={week.id}
            href={`#week-${week.id}`}
            className={
              activeItem === `Week ${week.id}`
                ? "sidebar-link active"
                : "sidebar-link"
            }
          >
            <span className="week-number">
              {week.id}
            </span>
            Week {week.id} - {week.title}
          </a>
        ))}

      </nav>

      {/* Footer navigation */}
      <div className="sidebar-footer">
        <a
          href="#progress"
          className={
            activeItem === "Progress"
              ? "sidebar-link active"
              : "sidebar-link"
          }
        >
          <span>◷</span>
          My Progress
        </a>
      </div>

    </aside>
  );
}

export default Sidebar;
