const db = require("../models");
const { Op, where } = require("sequelize");
const moment = require("moment");
let sequelize = require("sequelize");

db.messages.belongsTo(db.users, {
  foreignKey: "sender_id",
  as: "senderDetail",
});

db.messages.belongsTo(db.users, {
  foreignKey: "receiver_id",
  as: "receiverDetail",
});

db.chat_constants.belongsTo(db.users, {
  foreignKey: "receiver_id",
  as: "receiverDetail",
});

db.chat_constants.belongsTo(db.users, {
  foreignKey: "sender_id",
  as: "senderDetail",
});

db.chat_constants.belongsTo(db.messages, {
  foreignKey: "last_message_id",
  as: "lastMessageDetail",
});
module.exports = function (io) {
  io.on("connection", (socket) => {
    console.log(socket.id, "A user connected");

    socket.on("connectUser", async (rawData) => {
      try {
        const data =
          typeof rawData === "string" ? JSON.parse(rawData) : rawData;
        console.log("Parsed data:", data);

        const user_id = data?.user_id;
        if (!user_id) {
          console.error("user_id is undefined or missing");
          socket.emit("connectUser", {
            success: false,
            error: "user_id is required",
          });
          return;
        }

        const findData = await db.socket_user.findOne({
          where: { user_id },
        });

        if (!findData) {
          await db.socket_user.create({
            socketId: socket.id,
            user_id,
            is_online: 1,
          });
        } else {
          await db.socket_user.update(
            { socketId: socket.id },
            { where: { user_id } }
          );
        }

        socket.emit("connectUser", { success: true, data });
      } catch (error) {
        console.error("Error during Sequelize query:", error);
        socket.emit("connectUser", { success: false, error: error.message });
      }
    });
    socket.on("sendMessage", async (chatData) => {
      try {
        const data =
          typeof chatData === "string" ? JSON.parse(chatData) : chatData;

        const sender_id = data.sender_id;
        const receiver_id = data.receiver_id;
        const message = data.message;
        const msg_type = data.msg_type || 0;
        const chatType = data.type; // 1 => user to AI, 2 => AI to user

        if (!message) {
          return socket.emit("sendMessage", {
            success: false,
            error: "Message is required",
          });
        }

        // Validation for user to AI
        if (chatType === 1) {
          if (!sender_id) {
            return socket.emit("sendMessage", {
              success: false,
              error: "sender_id is required for user message",
            });
          }
        }

        // Validation for AI to user
        if (chatType === 2) {
          if (!receiver_id) {
            return socket.emit("sendMessage", {
              success: false,
              error: "receiver_id is required for AI message",
            });
          }
        }

        // Prepare fields based on type
        const finalSenderId = chatType === 1 ? sender_id : 0;
        const finalReceiverId = chatType === 1 ? 0 : receiver_id;

        // Save message to DB
        const chatMessage = await db.messages.create({
          sender_id: finalSenderId,
          receiver_id: finalReceiverId,
          deleted_id: 0,
          chat_constant_id: 0,
          message,
          message_type: msg_type,
          type: chatType,
        });

        const response = {
          success: true,
          message_id: chatMessage.id,
          sender_id: finalSenderId,
          receiver_id: finalReceiverId,
          message: chatMessage.message,
          msg_type: chatMessage.message_type,
          type: chatType,
          createdAt: chatMessage.createdAt,
        };

        socket.emit("sendMessage", response);
      } catch (error) {
        console.error("Error saving message:", error);
        socket.emit("sendMessage", { success: false, error: error.message });
      }
    });
    socket.on("get_message", async (chatData) => {
      try {
        const data =
          typeof chatData === "string" ? JSON.parse(chatData) : chatData;

        const sender_id = data.sender_id;

        if (!sender_id) {
          return socket.emit("error", { message: "sender_id is required" });
        }

        // Fetch user detail (sender)
        const senderDetail = await db.users.findOne({
          attributes: ["id", "name", "email", "image"],
          where: { id: sender_id },
        });

        if (!senderDetail) {
          return socket.emit("error", { message: "Sender details not found" });
        }

        // Fetch chat messages with AI
        const messages = await db.messages.findAll({
          include: [
            {
              attributes: ["id", "name", "email", "image"],
              model: db.users,
              as: "senderDetail",
            },
          ],
          where: {
            [Op.and]: [
              { deleted_id: { [Op.ne]: sender_id } }, // Exclude deleted by user
              {
                [Op.or]: [
                  { sender_id: sender_id, receiver_id: 0 }, // Sent by user to AI
                  { sender_id: 0, receiver_id: sender_id }, // Sent by AI to user
                ],
              },
            ],
          },
          order: [["createdAt", "ASC"]],
        });

        socket.emit("get_message", {
          messages,
          senderDetail,
          receiverDetail: {
            id: 0,
            name: "AI Assistant",
            email: "",
          },
        });
      } catch (error) {
        console.error("Error retrieving messages:", error);
        socket.emit("error", {
          message: "Failed to retrieve messages",
          error: error.message,
        });
      }
    });
    socket.on("chat_limit", async (chatData) => {
      try {
        const data =
          typeof chatData === "string" ? JSON.parse(chatData) : chatData;

        const sender_id = data.sender_id;

        if (!sender_id) {
          return socket.emit("chat_limit", {
            success: false,
            error: "sender_id is required",
          });
        }

        const user = await db.users.findOne({ where: { id: sender_id } });

        if (!user) {
          return socket.emit("chat_limit", {
            success: false,
            error: "User not found",
          });
        }

        // Check if user is unsubscribed
        if (user.subscribe == 0) {
          const startOfWeek = moment().startOf("week").toDate();
          const endOfWeek = moment().endOf("week").toDate();

          const weeklyMessageCount = await db.messages.count({
            where: {
              sender_id: sender_id,
              createdAt: {
                [Op.between]: [startOfWeek, endOfWeek],
              },
            },
          });

          if (weeklyMessageCount >= 5) {
            return socket.emit("chat_limit", {
              success: false,
              limitReached: true,
              error:
                "You have reached your weekly message limit. Please buy a subscription to continue.",
            });
          }

          return socket.emit("chat_limit", {
            success: true,
            limitReached: false,
            remaining: 5 - weeklyMessageCount,
            message: `You can still send ${
              5 - weeklyMessageCount
            } messages this week.`,
          });
        }

        // If user is subscribed, allow unlimited chat
        return socket.emit("chat_limit", {
          success: true,
          limitReached: false,
          message: "You are subscribed and can chat unlimited.",
        });
      } catch (error) {
        console.error("Error checking chat limit:", error);
        socket.emit("chat_limit", {
          success: false,
          error: "Failed to check chat limit",
          details: error.message,
        });
      }
    });
  });
};
