import { ref, push, set, update, remove, onValue, get } from "firebase/database";
import { database } from "./firebase.js";

// Save task to user's list
export async function createTask(userId, taskData) {
    if (!userId) throw new Error("User ID is required to create a task.");

    const tasksRef = ref(database, `users/${userId}/tasks`);
    const newTaskRef = push(tasksRef);

    await set(newTaskRef, {
        ...taskData,
        userId: userId,
        createdAt: new Date().toISOString()
    });

    console.log("Task created with ID:", newTaskRef.key);
    return newTaskRef.key;
}

// Listen for realtime updates on user's tasks
export function subscribeToTasks(userId, callback) {
    if (!userId) {
        callback([]);
        return () => { };
    }

    const tasksRef = ref(database, `users/${userId}/tasks`);

    return onValue(tasksRef, (snapshot) => {
        const data = snapshot.val();
        if (data) {
            // Firebase stores as object, we need array with IDs attached
            const tasks = Object.keys(data).map(key => ({ id: key, ...data[key] }));
            console.log("Tasks synced:", tasks.length);
            callback(tasks);
        } else {
            console.log("No tasks found for user");
            callback([]);
        }
    }, (error) => {
        console.error("Error subscribing to tasks:", error);
        callback([]);
    });
}

// Update specific fields on a task
export async function updateTask(userId, taskId, updates) {
    if (!userId || !taskId) throw new Error("User ID and Task ID are required.");

    const taskRef = ref(database, `users/${userId}/tasks/${taskId}`);
    await update(taskRef, {
        ...updates,
        updatedAt: new Date().toISOString()
    });
    console.log("Task updated:", taskId);
}

// Remove task permanently
export async function deleteTask(userId, taskId) {
    if (!userId || !taskId) throw new Error("User ID and Task ID are required.");

    const taskRef = ref(database, `users/${userId}/tasks/${taskId}`);
    await remove(taskRef);
    console.log("Task deleted:", taskId);
}
