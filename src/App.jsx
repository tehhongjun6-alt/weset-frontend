import { lazy, Suspense, useState } from "react";
import {
    BrowserRouter,
    Navigate,
    Route,
    Routes,
} from "react-router-dom";

import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";

import EditProfile from "./pages/EditProfile";
import Exercises from "./pages/Exercises";
import Feed from "./pages/Feed";
import Food from "./pages/Food";
import Friends from "./pages/Friends";
import Login from "./pages/Login";
import Profile from "./pages/Profile";
import RoutineDetail from "./pages/RoutineDetail";
import RoutineEditor from "./pages/RoutineEditor";
import Routines from "./pages/Routines";
import Signup from "./pages/Signup";
import UserProfile from "./pages/UserProfile";
import Workouts from "./pages/Workouts";
import { supabaseAuth } from "./supabaseAuth";

// The chart library is large, so this page is only downloaded when opened.
const Progress = lazy(() => import("./pages/Progress"));

export default function App() {
    const [token, setToken] = useState(
        localStorage.getItem("access_token") || ""
    );

    function handleLogin(accessToken) {
        localStorage.setItem(
            "access_token",
            accessToken
        );

        setToken(accessToken);
    }

    async function handleLogout() {
        try {
            await supabaseAuth.auth.signOut();
        } finally {
            localStorage.removeItem("access_token");
            setToken("");
        }
    }

    return (
        <BrowserRouter>
            <Routes>
                <Route
                    path="/"
                    element={
                        <Navigate
                            to={token ? "/feed" : "/login"}
                            replace
                        />
                    }
                />

                <Route
                    path="/login"
                    element={
                        token ? (
                            <Navigate
                                to="/feed"
                                replace
                            />
                        ) : (
                            <Login onLogin={handleLogin} />
                        )
                    }
                />

                <Route
                    path="/signup"
                    element={
                        token ? (
                            <Navigate
                                to="/feed"
                                replace
                            />
                        ) : (
                            <Signup onLogin={handleLogin} />
                        )
                    }
                />

                <Route
                    element={
                        <ProtectedRoute token={token} />
                    }
                >
                    <Route
                        element={
                            <Layout
                                onLogout={handleLogout}
                            />
                        }
                    >
                        <Route
                            path="/feed"
                            element={<Feed token={token} />}
                        />

                        <Route
                            path="/workouts"
                            element={<Workouts token={token} />}
                        />

                        <Route
                            path="/progress"
                            element={
                                <Suspense fallback={null}>
                                    <Progress token={token} />
                                </Suspense>
                            }
                        />

                        <Route
                            path="/routines"
                            element={<Routines token={token} />}
                        />

                        <Route
                            path="/routines/new"
                            element={<RoutineEditor token={token} />}
                        />

                        <Route
                            path="/routines/:id"
                            element={<RoutineDetail token={token} />}
                        />

                        <Route
                            path="/routines/:id/edit"
                            element={<RoutineEditor token={token} />}
                        />

                        <Route
                            path="/exercises"
                            element={<Exercises token={token} />}
                        />

                        <Route
                            path="/food"
                            element={<Food token={token} />}
                        />

                        <Route
                            path="/friends"
                            element={<Friends token={token} />}
                        />

                        <Route
                            path="/profile"
                            element={<Profile token={token} />}
                        />

                        <Route
                            path="/profile/edit"
                            element={<EditProfile token={token} />}
                        />

                        <Route
                            path="/users/:id"
                            element={<UserProfile token={token} />}
                        />
                    </Route>
                </Route>

                <Route
                    path="*"
                    element={
                        <Navigate
                            to="/"
                            replace
                        />
                    }
                />
            </Routes>
        </BrowserRouter>
    );
}
