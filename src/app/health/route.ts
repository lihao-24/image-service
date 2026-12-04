export function GET() {
  return Response.json({
    status: "ok",
    service: "image-service",
    ...(process.env.HAO_IMG_RELAY_SOCKET
      ? { hao_img_delivery: "remote-enabled" } : {}),
    message: "服务骨架运行正常"
  });
}
